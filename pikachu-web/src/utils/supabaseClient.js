import { createClient } from '@supabase/supabase-js';
import { readAuthReturn, returnUrl } from './authFlow';
import { cleanPlayerName, nameError } from './playerName'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Kiểm tra URL hợp lệ trước khi tạo client
const isValidUrl = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const canConnect = isValidUrl(supabaseUrl) && supabaseAnonKey.length > 10;
const redirectTo = returnUrl(window.location.origin, import.meta.env.BASE_URL);
const authReturn = readAuthReturn(window.location.href);
if (authReturn) {
  window.history.replaceState(window.history.state, '', authReturn.clean);
}

let supabase = null;
if (canConnect) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { flowType: 'pkce', detectSessionInUrl: false }
    });
  } catch (err) {
    console.warn('Supabase createClient failed:', err.message);
    supabase = null;
  }
}

export { supabase };

if (!supabase) {
  console.warn('Supabase not configured. Running in Offline (Local Fallback) mode.');
}


// Check if online mode is active
export const isOnline = () => {
  return supabase !== null;
};

// --- AUTHENTICATION HELPERS ---

// Consume a single-use code once, even when React StrictMode mounts twice.
async function completeAuthReturn() {
  if (!authReturn.code) return { error: { code: authReturn.cancelled ? 'access_denied' : 'invalid_return' } };
  try {
    const { error } = await supabase.auth.exchangeCodeForSession(authReturn.code);
    return { error };
  } catch {
    return { error: { code: 'network' } };
  }
}

export const authResult = supabase && authReturn ? completeAuthReturn() : null;

export async function googleEnabled() {
  if (!supabase) throw new Error('Offline');
  // The OAuth endpoint otherwise sends players to a raw JSON error page
  // when Google is disabled in the project's provider settings.
  const response = await fetch(new URL('/auth/v1/settings', supabaseUrl), {
    headers: { apikey: supabaseAnonKey },
    signal: AbortSignal.timeout(10000),
    cache: 'no-store'
  });
  if (!response.ok) throw new Error('Auth unavailable');
  const settings = await response.json();
  return settings.external?.google === true;
}

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, queryParams: { prompt: 'select_account' } }
  });
  if (error) throw error;
}

export async function sendSignInLink(email) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo, shouldCreateUser: true }
  });
  if (error) throw error;
}

export async function playerNickname(name = null) {
  if (!supabase || (name !== null && nameError(name))) throw Error('Invalid name or offline')
  const { data, error } = await supabase.rpc('my_player_name', {
    desired: name === null ? null : cleanPlayerName(name),
  }).abortSignal(AbortSignal.timeout(8000))
  if (error) throw error
  if (data?.error) throw Object.assign(Error(data.error), {code:data.error})
  if (!data?.name) throw Error('No nickname')
  return data
}

export const signUpUser = async (email, password, displayName) => {
  if (!isOnline()) throw new Error("Offline Mode: Không có kết nối mạng.");
  const check = await supabase.rpc('player_name_available', { desired: displayName })
    .abortSignal(AbortSignal.timeout(8000))
  if (check.error) throw check.error
  if (!check.data) throw Object.assign(Error('Name taken'), {code:'name_taken'})
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        display_name: displayName
      }
    }
  });
  if (error) throw error;
  return data;
};

export const signInUser = async (email, password) => {
  if (!isOnline()) throw new Error("Offline Mode: Không có kết nối mạng.");
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });
  if (error) throw error;
  return data;
};

export const signOutUser = async () => {
  if (!isOnline()) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
};

export const getCurrentUser = async () => {
  if (!isOnline()) return null;
  const { data: { user } } = await supabase.auth.getUser();
  return user;
};

export const onAuthChange = (callback) => {
  if (!isOnline()) return () => {};
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    callback(session?.user || null);
  });
  return () => subscription.unsubscribe();
};

// --- LEADERBOARD HELPERS ---

// Historical scores remain on the original Supabase project. Never mix them into verified standings.
export async function fetchLegacyLeaderboard(category, signal) {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.from('leaderboard')
      .select('player_name,score,elapsed_time,user_id')
      .eq('category', category)
      .order('score', {ascending:false}).order('elapsed_time', {ascending:true})
      .limit(100).abortSignal(signal)
    return error ? null : data
  } catch { return null }
}

export async function fetchOnlineLeaderboard(mode,signal,span,peers) {
  if (!supabase) return null
  try {
    const {data,error}=await supabase.rpc('standings',{mode,span,peers}).abortSignal(signal)
    return error?null:data
  } catch {return null}
}

// --- ACHIEVEMENTS SYSTEM (UNIFIED ONLINE/OFFLINE) ---

export const ALL_ACHIEVEMENTS = [
  { id: 'first_win', name: 'Người Mới Bắt Đầu', desc: 'Thắng một ván chơi Classic bất kỳ.', icon: '🏆' },
  { id: 'combo_5', name: 'Chiến Thần Tốc Độ', desc: 'Đạt Combo x5 trong chế độ Overload.', icon: '⚡' },
  { id: 'survive_120', name: 'Kẻ Sống Sót', desc: 'Sinh tồn được 120 giây trong Overload.', icon: '🛡️' },
  { id: 'score_500', name: 'Vua Nối Cặp', desc: 'Đạt 500 điểm ở Cổ điển hoặc Overload.', icon: '👑' },
  { id: 'cleanse_all', name: 'Kẻ Dọn Dẹp', desc: 'Dọn sạch toàn bộ bàn cờ trong Overload.', icon: '🧹' }
];

// Old device-level data stays with the guest. Never import another account's cache.
const achievementKey = userId => userId ? 'pikachu_achievements:' + userId : 'pikachu_achievements';

export const getLocalAchievements = (userId) => {
  try {
    const saved = JSON.parse(localStorage.getItem(achievementKey(userId)));
    return Array.isArray(saved) ? ALL_ACHIEVEMENTS.filter(a => saved.includes(a.id)).map(a => a.id) : [];
  } catch (e) {
    return [];
  }
};

export const saveLocalAchievements = (list, userId) => {
  try {
    localStorage.setItem(achievementKey(userId), JSON.stringify(list));
  } catch {
    // The remote write can still succeed if device storage is full.
  }
};

export const fetchAchievements = async (userId) => {
  const localList = getLocalAchievements(userId);
  if (!isOnline() || !userId) {
    return localList;
  }
  
  try {
    const { data, error } = await supabase
      .from('user_achievements')
      .select('achievement_id')
      .eq('user_id', userId);
      
    if (error) throw error;
    
    const onlineIds = data.map(item => item.achievement_id);
    // Trộn lẫn thành tựu cục bộ và online để đồng bộ hóa
    const merged = Array.from(new Set([...getLocalAchievements(userId), ...onlineIds]));
    saveLocalAchievements(merged, userId);
    
    // Nếu có thành tựu local chưa được đẩy lên, đồng bộ hóa lên database
    const toSync = localList.filter(id => !onlineIds.includes(id));
    for (const id of toSync) {
      await supabase
        .from('user_achievements')
        .insert({ user_id: userId, achievement_id: id })
        .maybeSingle(); // Bỏ qua nếu đã tồn tại
    }
    
    return merged;
  } catch (err) {
    console.error("Lỗi đồng bộ thành tựu:", err);
    return localList;
  }
};

export const unlockAchievement = async (achievementId) => {
  const session = isOnline() ? (await supabase.auth.getSession()).data.session : null;
  const userId = session?.user.id;
  // 1. Cập nhật cục bộ
  const localList = getLocalAchievements(userId);
  if (localList.includes(achievementId)) return false; // Đã mở khóa trước đó
  
  const newList = [...localList, achievementId];
  saveLocalAchievements(newList, userId);
  
  // 2. Cập nhật online nếu đã đăng nhập
  if (userId) {
    try {
      await supabase.from('user_achievements')
        .insert({ user_id: userId, achievement_id: achievementId });
    } catch (err) {
      console.error("Lỗi lưu thành tựu online:", err);
    }
  }
  return true; // Trả về true để thông báo UI mở khóa thành tựu mới!
};
