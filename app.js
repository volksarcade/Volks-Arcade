(() => {
  const KEY = 'volksArcadePreview.v1';
  const databaseMode = Boolean(window.VABackendReady);
  const dayKey = new Date().toISOString().slice(0, 10);
  const defaults = {
    profile: { display: 'VOLK', bio: 'The Future is not a river to carry us.', favoriteGames: 'Star Citizen, Sea of Thieves', discord: '', twitch: 'https://www.twitch.tv/volksarcade', kick: 'https://kick.com/volksarcade', youtube: 'https://www.youtube.com/@VolksArcade', steam: 'https://steamcommunity.com/profiles/76561198924911916/', tiktok: 'https://www.tiktok.com/@volksarcade', instagram: 'https://www.instagram.com/volksarcade/', public: true, online: true, avatar: '', logo: '', banner: '', bannerPosition:{x:50,y:50} },
    xp: 0, spendableXp: 0, wallet: 0, accountCreated:false, platformChats:{global:[{id:'welcome',author:'VOLKS ARCADE',rank:'SYSTEM',text:'Welcome to the Platform chat. Pick a crew room on the left and keep it respectful.',createdAt:new Date().toISOString()}]}, activeChatRoom:'global', moderationHistory:[], economyVersion: 2, premiumTrial: { used:false, expiresAt:'' }, level: 18, badges: ['Arcade Regular', 'Star Citizen', 'Community', 'Event Winner', 'Faction Member', 'Veteran', 'First Game Played', 'Creator'],
    owned: [], equipped: {}, snakeBest: 0, tetrisBest: 0, reactionBest: null, rewards: {}, factions: [],
    factionClaims: [
      { claimId:'claim-volkah-preview', username:'VOLK', factionId:'house-volkah', factionName:"House of Vol'Kah", game:'Star Trek Online', characterName:"Vol'Kah", claimedRank:'JoH — Leader of the House', status:'approved', submittedAt:'Owner profile', reviewedBy:'EmperorVolkorian' },
      { claimId:'claim-ueeif-colonel-preview', username:'VOLK', factionId:'ueeif', factionName:'United Empire of Earth Imperial Fleet (UEEIF)', game:'Star Citizen', characterName:'EmperorVolkorian', claimedRank:'Colonel', status:'approved', submittedAt:'Owner profile', reviewedBy:'EmperorVolkorian' },
      { claimId:'claim-vampiric-overlord-preview', username:'VOLK', factionId:'vampiric-hierarchy', factionName:'Vampiric Hierarchy', game:'The Elder Scrolls Online', characterName:'EmperorVolkorian', claimedRank:'Vampire Overlord', status:'approved', submittedAt:'Owner profile', reviewedBy:'EmperorVolkorian' }
    ],
    staffAccess: [], moderatorAssignments: [], moderatorApplications: [], staffNotes: [], communityClaims: [], memberOverrides: {}, removedMembers: [], premiumApplications: [],
    daily: {}, supportLinks:{paypal:'https://www.paypal.biz/volksarcade',subscription:''}, settings: { profilePublic: true, showActivity: true, showOnline: true, reducedMotion: false }, chats: {}
  };
  let data = load();
  let weeklyGameAchievements = [];
  let weeklyGameLeaderboardRows = [];
  let siteConfiguration = { siteTitle:'VOLKS ARCADE', tagline:'PLAY · CONNECT · CREATE', status:'online', statusMessage:'', maintenance:{}, broadcasts:{}, featuredVideos:[] };
  let siteConfigurationLoading = false;
  let creatorFeedData = { ready:false, channels:{}, videos:[], updatedAt:null };
  let creatorFeedLoading = false;
  let recentSignups = [];
  let recentSignupsState = 'loading';
  let liveMemberDirectory = [];
  let liveDonatorUserIds = new Set();
  let liveVaPlusUserIds = new Set();
  let liveSocialBadges = [];
  let liveMemberSocialBadges = new Map();
  let liveMemberDirectoryState = 'idle';
  let googleProfileSetupRequired = false;
  // When the live backend is enabled, never render a cached/demo player as a guest.
  // The account and staff state are repopulated only after Supabase confirms a session.
  function clearLiveGuestState() {
    weeklyGameAchievements = [];
    weeklyGameLeaderboardRows = [];
    liveDonatorUserIds = new Set();
    liveVaPlusUserIds = new Set();
    liveSocialBadges = [];
    liveMemberSocialBadges = new Map();
    googleProfileSetupRequired = false;
    data.currentUserId = null;
    data.accountCreated = false;
    data.profile = { ...defaults.profile, display:'', bio:'', favoriteGames:'', discord:'', twitch:'', kick:'', youtube:'', steam:'', tiktok:'', instagram:'', public:false, online:false, avatar:'', logo:'', banner:'', bannerPosition:{x:50,y:50} };
    data.xp = 0; data.spendableXp = 0; data.wallet = 0; data.level = 1; data.badges = [];
    data.factionClaims = []; data.premiumApplications = []; data.staffAccess = []; data.moderatorAssignments = [];
    data.platformChats = {}; data.activeChatRoom = 'global'; data.notifications = []; data.databaseNotifications=[]; data.playerStreak={current_streak:0,best_streak:0,last_active_day:null,at_risk:false}; if(streakReminderTimer)clearTimeout(streakReminderTimer);
    data.staffNotes = []; data.moderatorApplications = []; data.communityClaims = []; data.adminAttention=[];
    data.memberOverrides = {}; data.memberWallets = {}; data.removedMembers = [];
  }
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (stored && Number(stored.economyVersion || 0) < 2) {
      data.spendableXp = Math.max(0, Number(stored.spendableXp ?? stored.wallet ?? stored.xp ?? 0) || 0);
      data.wallet = 0;
      data.economyVersion = 2;
    }
  } catch {}
  let streakReminderTimer;
  clearLiveGuestState();
  data.spendableXp = Math.max(0, Number(data.spendableXp) || 0);
  data.wallet = Math.max(0, Number(data.wallet) || 0);
  data.premiumTrial = { used:Boolean(data.premiumTrial?.used), expiresAt:String(data.premiumTrial?.expiresAt || '') };
  for (const key of ['twitch', 'kick', 'youtube', 'steam']) if (!String(data.profile[key] || '').trim()) data.profile[key] = defaults.profile[key];
  let toastTimer;
  let snakeTimer;
  let tetrisTimer;
  let gameKeyController;
  let gameTimeouts = [];
  let arcadeFrame = 0;
  let reactionTimer;
  let premiumTrialTimer;
  let liveChatChannel = null;
  let liveChatRoom = '';
  let livePresenceChannel = null;
  let livePresenceIds = new Set();
  let chatRosterFilter = 'active';
  let memberDirectoryFilter = 'all';
  let memberDirectorySort = 'recent';
  let reactionStarted = 0;
  let ladder = null;
  let previewOriginalProfile = null;
  let previewOriginalXp = null;

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      const factionClaims = Array.isArray(saved.factionClaims) ? saved.factionClaims : [];
      for (const seed of defaults.factionClaims) if (!factionClaims.some(claim => claim.factionId === seed.factionId)) factionClaims.push(structuredClone(seed));
      const ueeifClaim = factionClaims.find(claim => claim.claimId === 'claim-ueeif-colonel-preview');
      for(const seedId of ['claim-volkah-preview','claim-ueeif-colonel-preview','claim-vampiric-overlord-preview']){const seeded=factionClaims.find(claim=>claim.claimId===seedId);if(seeded&&!seeded.username)seeded.username='VOLK';}
      if (ueeifClaim?.status === 'pending' && ueeifClaim.characterName === 'VOLK') ueeifClaim.characterName = 'EmperorVolkorian';
      for (const claim of factionClaims) if (['claim-volkah-preview','claim-ueeif-colonel-preview'].includes(claim.claimId) && claim.status === 'pending') { claim.status = 'approved'; claim.reviewedBy = 'EmperorVolkorian'; claim.reviewedAt = 'Owner profile'; }
      return { ...structuredClone(defaults), ...saved, profile: { ...defaults.profile, ...(saved.profile || {}) }, settings: { ...defaults.settings, ...(saved.settings || {}) }, supportLinks:{...defaults.supportLinks,...(saved.supportLinks||{}),paypal:saved.supportLinks?.paypal||defaults.supportLinks.paypal}, daily: saved.daily || {}, chats: {}, platformChats:saved.platformChats||structuredClone(defaults.platformChats), activeChatRoom:saved.activeChatRoom||'global', moderationHistory:Array.isArray(saved.moderationHistory)?saved.moderationHistory:[], accountCreated:saved.accountCreated!==false, factions: saved.factions || [], factionClaims, staffAccess: Array.isArray(saved.staffAccess) ? saved.staffAccess : structuredClone(defaults.staffAccess), moderatorAssignments:Array.isArray(saved.moderatorAssignments)?saved.moderatorAssignments:[], moderatorApplications:Array.isArray(saved.moderatorApplications)?saved.moderatorApplications:[], staffNotes:Array.isArray(saved.staffNotes)?saved.staffNotes:[], communityClaims:Array.isArray(saved.communityClaims)?saved.communityClaims:[], memberOverrides: saved.memberOverrides || {}, removedMembers: saved.removedMembers || [], premiumApplications: Array.isArray(saved.premiumApplications) ? saved.premiumApplications : [], owned: saved.owned || [], equipped: saved.equipped || {}, rewards: saved.rewards || {} };
    } catch { return structuredClone(defaults); }
  }
  function persist() { data.economyVersion=2;const saved=isNewPlayerPreview()?{...data,profile:previewOriginalProfile,xp:previewOriginalXp.xp,spendableXp:previewOriginalXp.spendableXp,wallet:previewOriginalXp.wallet,level:previewOriginalXp.level,badges:previewOriginalXp.badges,accountCreated:true}:data; localStorage.setItem(KEY, JSON.stringify(saved)); }
  async function hydrateBackendUser(backend, user) {
    const [profile, wallet, staff, claims, support, entitlements, communityRows, moderationRows, weeklyAwards, socialBadges] = await Promise.all([backend.profile(user.id), backend.wallet(user.id), backend.staffAssignment(user.id), backend.factionApplications(user.id), backend.supportApplications(user.id), backend.premiumEntitlements(user.id), backend.communityXpClaims(user.id), backend.moderationActions(), backend.weeklyGameWinnerAchievements(user.id), backend.mySocialFollowBadges(user.id)]);
    liveSocialBadges = socialBadges || [];
    weeklyGameAchievements = weeklyAwards || [];
    const authProvider = user.app_metadata?.provider || user.identities?.[0]?.provider;
    googleProfileSetupRequired = authProvider === 'google' && user.user_metadata?.profile_complete !== true;
    const links = profile.social_links || {};
    const role = ({ owner:'Owner', administrator:'Administrator', moderator:'Moderator', content_manager:'Content Manager' })[staff?.role] || '';
    data.currentUserId = user.id;
    data.accountCreated = true;
    data.profile = { ...defaults.profile, display:profile.username, bio:profile.bio || '', favoriteGames:Array.isArray(profile.favorite_games) ? profile.favorite_games.join(', ') : '', discord:links.discord || '', twitch:links.twitch || '', kick:links.kick || '', youtube:links.youtube || '', steam:links.steam || '', tiktok:links.tiktok || '', instagram:links.instagram || '', avatar:profile.avatar_url || '', banner:profile.banner_url || '', bannerPosition:profile.banner_position||{x:50,y:50}, public:profile.is_public, online:profile.show_online };
    data.xp = Number(wallet?.lifetime_xp || 0); data.spendableXp = Number(wallet?.spendable_xp || 0); data.wallet = Number(wallet?.va_coins || 0); data.level = levelFor(data.xp).level;
    const ownModeration=moderationRows[0];
    if(ownModeration&&['suspend','ban'].includes(ownModeration.action)&&(!ownModeration.ends_at||new Date(ownModeration.ends_at).getTime()>Date.now())){
      data.memberOverrides[profile.username]={status:ownModeration.action==='ban'?'banned':'suspended',reason:ownModeration.reason,categories:ownModeration.categories||[],endsAt:ownModeration.ends_at,startedAt:ownModeration.created_at};
    }else delete data.memberOverrides[profile.username];
    data.owned = (await backend.ownedStoreItems(user.id)).map(row=>row.item_id);
    const remoteCosmetics=profile.equipped_cosmetics&&typeof profile.equipped_cosmetics==='object'&&!Array.isArray(profile.equipped_cosmetics)?profile.equipped_cosmetics:{};
    const validCosmetics=source=>Object.fromEntries(Object.entries(source||{}).filter(([kind,id])=>{const item=rewardCatalog.find(reward=>reward.id===id&&reward.kind===kind&&!reward.unlockOnly);return item&&ownsReward(item);}));
    const savedCosmetics=validCosmetics(remoteCosmetics);
    if(Object.keys(savedCosmetics).length){data.equipped=savedCosmetics;}
    else{const legacyCosmetics=validCosmetics(data.equipped);data.equipped={};if(Object.keys(legacyCosmetics).length){try{data.equipped=await backend.saveEquippedCosmetics(legacyCosmetics)||legacyCosmetics;}catch(error){console.warn('Equipped profile cosmetics could not be migrated:',error.message);}}}
    if (role === 'Owner' || role === 'Administrator' || (staff?.role === 'moderator' && (staff.scopes||[]).includes('staff-notes'))) {
      try { const notes=await backend.staffNotes(); data.staffNotes=notes.map(row=>({id:row.id,text:row.body,status:row.state==='done'?'done':row.state==='in_progress'?'progress':'blank',createdBy:row.author_id===user.id?profile.username:'Staff',createdAt:row.created_at})); } catch(error) { console.warn('Shared staff notes could not load:',error.message); }
    }
    data.staffAccess = role ? [{ username:profile.username, role, gameHandle:'' }] : [];
    data.moderatorAssignments = role === 'Moderator' ? (staff.scopes || []).map(scope => ({ username:profile.username, scope })) : [];
    const rankKeys={ 'house-volkah':['bekk','la-commander','boq-colonel','sa-general','aj-admiral','council','joh'], ueeif:['colonel','major','warrant-officer','sergeant','private','recruit'], 'vampiric-hierarchy':['vampire-overlord','vampire-council','royal-vampire','vampire-lord','vampire-general','vampire','purebloods'], 'volkori-family':['mob-boss','underboss','capo','lieutenant','soldier','associate','prospective-member'] };
    data.factionClaims=claims.map(claim=>{const faction=factionCatalog().find(item=>item.id===claim.faction_id),rankIndex=rankKeys[claim.faction_id]?.indexOf(claim.rank_key)??-1;return {claimId:claim.id,username:profile.username,factionId:claim.faction_id,factionName:faction?.name||claim.faction_id,game:faction?.game||'',characterName:claim.character_name,claimedRank:faction?.ranks[rankIndex]||claim.rank_key,status:claim.status==='denied'?'declined':claim.status,submittedAt:claim.created_at};});
    data.premiumApplications=support.map(item=>{const entitlement=entitlements.find(row=>row.external_reference===item.id&&row.entitlement_key==='premium');return {id:item.id,username:profile.username,type:item.plan_key||item.category,kind:item.category,amountGbp:Number(item.donation_amount_gbp)||0,platform:item.provider,reference:item.access_code?'Access code submitted':(item.external_reference||'Support submitted for review'),accessCode:item.access_code||'',codeProvided:Boolean(item.access_code),status:item.status==='denied'?'declined':item.status,expiresAt:entitlement?.ends_at||'',durationMonths:/legacy|year/i.test(item.plan_key||'')?12:1,submittedAt:item.created_at};});
    data.communityClaims=communityRows.map(row=>({id:row.id,username:profile.username,missionId:row.mission_key,platform:row.provider,proof:row.proof,xp:Number(row.xp_reward)||0,status:row.status==='denied'?'declined':row.status,submittedAt:row.created_at}));
    await refreshStreakAndNotifications(false); scheduleStreakReminder();
    persist(); update();
    refreshRecentSignups();
    if (document.getElementById('page-guilds')?.classList.contains('active') && databaseMode && data.currentUserId) void refreshMemberDirectory();
    if (document.getElementById('page-members')?.classList.contains('active') && can(role, 'manageMembers')) refreshMemberDirectory();
    if(role||data.moderatorAssignments.length){ await refreshBackendAdminData(); void refreshMemberDirectory(); }
    if (googleProfileSetupRequired) openModal('google-profile');
  }
  async function refreshBackendAdminData(){
    if(!databaseMode||!data.currentUserId)return;
    try{
      const backend=await window.VABackendReady;
      const [factionRows,supportRows,modRows,xpRows,staffRows,moderationRows]=await Promise.all([
        backend.pendingFactionApplications(),backend.pendingSupportApplications(),backend.pendingModeratorApplications(),backend.pendingCommunityXpClaims(),backend.staffAssignments(),
        can(currentStaffRole(),'manageMembers')?backend.moderationActions():Promise.resolve([])
      ]);
      const ids=[...new Set([...factionRows,...supportRows,...modRows,...xpRows,...staffRows,...moderationRows].map(row=>row.user_id).filter(Boolean))];
      const profiles=await backend.profilesFor(ids),names=new Map(profiles.map(profile=>[profile.id,profile.username]));
      const rankKeys={ 'house-volkah':['bekk','la-commander','boq-colonel','sa-general','aj-admiral','council','joh'], ueeif:['colonel','major','warrant-officer','sergeant','private','recruit'], 'vampiric-hierarchy':['vampire-overlord','vampire-council','royal-vampire','vampire-lord','vampire-general','vampire','purebloods'], 'volkori-family':['mob-boss','underboss','capo','lieutenant','soldier','associate','prospective-member'] };
      data.factionReviewQueue=factionRows.map(row=>{const faction=factionCatalog().find(item=>item.id===row.faction_id),rankIndex=rankKeys[row.faction_id]?.indexOf(row.rank_key)??-1;return {claimId:row.id,username:names.get(row.user_id)||'Player',factionId:row.faction_id,factionName:faction?.name||row.faction_id,game:faction?.game||'',characterName:row.character_name,claimedRank:faction?.ranks[rankIndex]||row.rank_key,status:'pending',submittedAt:row.created_at};});
      data.premiumReviewQueue=supportRows.map(row=>({id:row.id,username:names.get(row.user_id)||'Player',type:row.plan_key||row.category,kind:row.category,amountGbp:Number(row.donation_amount_gbp)||0,platform:row.provider,reference:row.access_code?'Access code: '+row.access_code:(row.external_reference||'Support submitted for review'),accessCode:row.access_code||'',codeProvided:Boolean(row.access_code),durationMonths:/legacy|year/i.test(row.plan_key||'')?12:1,status:row.status,submittedAt:row.created_at}));
      data.moderatorApplications=modRows.map(row=>({id:row.id,username:names.get(row.user_id)||'Player',scopes:row.requested_scopes||[],decisions:row.decisions||{},status:row.status,submittedAt:row.created_at}));
      data.pendingCommunityXpClaims=xpRows.map(row=>({id:row.id,username:names.get(row.user_id)||'Player',missionId:row.mission_key,platform:row.provider,proof:row.proof,xp:Number(row.xp_reward)||0,status:'pending',submittedAt:row.created_at}));
      data.staffAccess=staffRows.map(row=>({id:row.user_id,username:names.get(row.user_id)||'Player',gameHandle:'',role:({owner:'Owner',administrator:'Administrator',moderator:'Moderator',content_manager:'Content Manager'})[row.role]||'Moderator',scopes:row.scopes||[],assignedBy:row.assigned_by}));
      data.moderatorAssignments=staffRows.filter(row=>row.role==='moderator').flatMap(row=>(row.scopes||[]).map(scope=>({id:row.user_id+':'+scope,username:names.get(row.user_id)||'Player',scope,assignedBy:names.get(row.assigned_by)||'admin'})));
      if(can(currentStaffRole(),'manageMembers')){
        data.moderationHistory=moderationRows.map(row=>({id:row.id,userId:row.user_id,username:names.get(row.user_id)||'Player',action:row.action==='restore'?'restored':row.action,reason:row.reason,categories:row.categories||[],currentEnd:row.ends_at,by:names.get(row.moderator_id)||'Staff',at:row.created_at}));
        const latest=new Map();for(const row of moderationRows)if(!latest.has(row.user_id))latest.set(row.user_id,row);
        data.memberOverrides={};
        for(const [userId,row] of latest){const active=['suspend','ban'].includes(row.action)&&(!row.ends_at||new Date(row.ends_at).getTime()>Date.now());if(active){const username=names.get(userId);if(username)data.memberOverrides[username]={status:row.action==='ban'?'banned':'suspended',reason:row.reason,categories:row.categories||[],endsAt:row.ends_at,startedAt:row.created_at};}}
      }
      data.adminAttention=[];
      const viewerRole=staffRecord(data.profile.display)?.role||(moderatorAssignmentsFor(data.profile.display).length?'Moderator':'');
      const attention=[
        ['Faction applications',can(viewerRole,'reviewClaims')?data.factionReviewQueue.length:0,'#admin-claim-queue',null],
        ['Support access requests',can(viewerRole,'reviewPremium')?data.premiumReviewQueue.length:0,'#admin-premium-review',null],
        ['Moderator applications',can(viewerRole,'manageModerators')?data.moderatorApplications.filter(row=>['pending','partial'].includes(row.status)).length:0,'#admin-community-staff','applications'],
        ['Community XP claims',can(viewerRole,'reviewCommunity')?data.pendingCommunityXpClaims.length:0,'#admin-community-xp',null]
      ];
      data.adminAttention=attention.filter(([,count])=>count>0).map(([label,count,target,tab])=>({label,count,target,tab}));
      renderAdminClaims();renderPremiumClaims();renderCommunityXpClaims();renderAdminStaff();renderAdminModerators();renderAdminMembers(document.getElementById('admin-member-search')?.value||'');renderMembers();renderSanctions();updateNotificationBadge();
    }catch(error){console.warn('Admin data refresh failed:',error.message);}
  }
  function num(n) { return Number(n || 0).toLocaleString('en-GB'); }
  function timeAgo(value) {
    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return 'Recently';
    const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} min${minutes === 1 ? '' : 's'} ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
    return new Date(value).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
  }
  async function refreshWeeklyLeaderboard() {
    const hosts=[document.getElementById('home-weekly-leaderboard'),document.getElementById('arcade-weekly-leaderboard')].filter(Boolean);
    if(!hosts.length)return;
    if(!databaseMode){hosts.forEach(host=>host.innerHTML='<div class="empty-state">Live weekly rankings appear here after database sign-in is enabled.</div>');return;}
    hosts.forEach(host=>host.innerHTML='<div class="empty-state">Loading live rankings…</div>');
    try{
      const backend=await window.VABackendReady,rows=await backend.weeklyXpLeaderboard(10);
      const scoredRows=rows.filter(row=>num(row.weekly_xp)>0);
      hosts.forEach(host=>{
        if(!rows.length){host.innerHTML='<div class="empty-state">No public player profiles are available for this ranking.</div>';return;}
        if(!scoredRows.length){host.innerHTML='<div class="empty-state weekly-no-scores"><b>No XP logged this week yet.</b><small>Play an XP-enabled game to claim the top spot.</small><button type="button" class="button button-dark compact" data-go="arcade">PLAY A GAME ↗</button></div>';return;}
        const limit=host.id==='home-weekly-leaderboard'?5:10;
        host.innerHTML=scoredRows.slice(0,limit).map((row,index)=>{
          const place=String(row.place||index+1).padStart(2,'0'),name=esc(row.username),avatar=esc(String(row.username||'P').trim().charAt(0).toUpperCase());
          return '<div class="leader-row"><span class="leader-place '+(index===0?'first':index===1?'second':'')+'">'+place+'</span><span class="avatar '+['avatar-cyan','avatar-purple','avatar-amber'][index%3]+'">'+avatar+'</span><span class="leader-name"><b><button type="button" class="profile-name-link" data-view-profile-name="'+name+'">'+name+'</button></b><small>VOLKS ARCADE · THIS WEEK</small></span><span class="leader-xp">'+num(row.weekly_xp)+' <small>XP</small></span><span class="leader-badge">✦</span></div>';
        }).join('');
      });
    }catch(error){console.warn('Weekly rankings could not load:',error.message);hosts.forEach(host=>host.innerHTML='<div class="empty-state">Weekly rankings are temporarily unavailable.</div>');}
  }
  function renderWeeklyArcadeGameLeaderboard(){
    const host=document.getElementById('arcade-weekly-game-board'),select=document.getElementById('arcade-weekly-game-select');if(!host||!select)return;
    const selected=select.value,rows=weeklyGameLeaderboardRows.filter(row=>row.game_key===selected);
    if(!databaseMode){host.innerHTML='<div class="empty-state">Weekly game rankings appear after sign-in.</div>';return;}
    if(!rows.length){host.innerHTML='<div class="empty-state">No verified scores for '+esc(arcadeGameNames[selected]||'this game')+' yet this week.</div>';return;}
    host.innerHTML=rows.slice(0,3).map((row,index)=>'<div class="leader-row"><span class="leader-place '+(index===0?'first':index===1?'second':'')+'">'+String(row.place||index+1).padStart(2,'0')+'</span><span class="avatar '+['avatar-cyan','avatar-purple','avatar-amber'][index%3]+'">'+esc(String(row.username||'P').trim().slice(0,1).toUpperCase())+'</span><span class="leader-name"><b><button type="button" class="profile-name-link" data-view-profile-name="'+esc(row.username||'')+'">'+esc(row.username||'Player')+'</button></b><small>'+esc(arcadeGameNames[selected]||selected)+' · THIS WEEK</small></span><span class="leader-xp">'+num(row.score)+' <small>PTS</small></span><span class="leader-badge">✦</span></div>').join('');
  }
  async function refreshWeeklyArcadeGameLeaderboard(){
    const host=document.getElementById('arcade-weekly-game-board');if(!host)return;
    if(!databaseMode){renderWeeklyArcadeGameLeaderboard();return;}
    host.innerHTML='<div class="empty-state">Loading this week’s game scores…</div>';
    try{const backend=await window.VABackendReady;weeklyGameLeaderboardRows=await backend.weeklyArcadeGameLeaderboard()||[];renderWeeklyArcadeGameLeaderboard();}
    catch(error){console.warn('Weekly game rankings could not load:',error.message);host.innerHTML='<div class="empty-state">Game rankings are temporarily unavailable.</div>';}
  }
  function renderRecentActivity() {
    const host = document.getElementById('home-activity-list');
    if (!host) return;
    if (recentSignupsState === 'loading') { host.innerHTML = '<div class="empty-state">Loading recent players…</div>'; return; }
    if (recentSignupsState === 'error') { host.innerHTML = '<div class="empty-state">Recent activity is temporarily unavailable.</div>'; return; }
    host.innerHTML = recentSignups.length ? recentSignups.slice(0, 3).map((player, index) => `<div class="activity-item"><span class="activity-icon ${index === 0 ? 'red' : index === 1 ? 'purple' : 'gold'}">✦</span><span><b><button type="button" class="profile-name-link" data-view-profile-name="${esc(player.username)}">${esc(player.username)}</button></b> joined <strong>VOLKS ARCADE</strong><small>${esc(timeAgo(player.created_at))}</small></span></div>`).join('') : '<div class="empty-state">No public player accounts yet. New members will appear here.</div>';
  }
  async function refreshRecentSignups() {
    if (!databaseMode) { recentSignupsState = 'ready'; renderRecentActivity(); return; }
    try {
      const backend = await window.VABackendReady;
      recentSignups = await backend.recentSignups(3);
      recentSignupsState = 'ready';
    } catch (error) {
      recentSignupsState = 'error';
      console.warn('Recent player activity could not load:', error.message);
    }
    renderRecentActivity();
  }
  async function refreshMemberDirectory(query = '') {
    if (!databaseMode || !data.currentUserId) return;
    liveMemberDirectoryState = 'loading';
    try {
      const backend = await window.VABackendReady;
      const [profiles,donatorIds,vaPlusIds,socialRows] = await Promise.all([backend.memberDirectory(),backend.memberDonatorIds(),backend.memberVaPlusIds(),backend.publicMemberSocialBadges()]);
      liveDonatorUserIds = new Set((donatorIds||[]).map(id=>String(id)));
      liveVaPlusUserIds = new Set((vaPlusIds||[]).map(id=>String(id)));
      liveMemberSocialBadges = new Map(); for(const row of socialRows||[]){const key=String(row.user_id);liveMemberSocialBadges.set(key,[...(liveMemberSocialBadges.get(key)||[]),row.provider]);}
      const colors = ['avatar-cyan','avatar-purple','avatar-amber'];
      const rankKeys = {
        'house-volkah':['bekk','la-commander','boq-colonel','sa-general','aj-admiral','council','joh'],
        ueeif:['colonel','major','warrant-officer','sergeant','private','recruit'],
        'vampiric-hierarchy':['vampire-overlord','vampire-council','royal-vampire','vampire-lord','vampire-general','vampire','purebloods'], 'volkori-family':['mob-boss','underboss','capo','lieutenant','soldier','associate','prospective-member']
      };
      liveMemberDirectory = profiles.map((profile, index) => {
        const xp = Number(profile.lifetime_xp) || 0;
        const playerLevel = levelFor(xp).level;
        const affiliations = (profile.faction_memberships || []).map(row => {
          const faction = factionCatalog().find(item => item.id === row.faction_id);
          const rankIndex = rankKeys[row.faction_id]?.indexOf(row.rank_key) ?? -1;
          return { faction:faction?.name || row.faction_id, factionId:row.faction_id, game:faction?.game || '', rank:faction?.ranks[rankIndex] || row.rank_key, isLeader:Boolean(row.is_leader) };
        });
        return {
          id:profile.user_id, name:profile.username, initial:(profile.username[0] || 'P').toUpperCase(), color:colors[index % colors.length], isDonator:liveDonatorUserIds.has(String(profile.user_id)), isVaPlus:liveVaPlusUserIds.has(String(profile.user_id)), socialBadges:(liveMemberSocialBadges.get(String(profile.user_id))||[]).map(provider=>provider==='twitch'?'Twitch Supporter':provider==='youtube'?'YouTube Supporter':provider==='kick'?'Kick Supporter':null).filter(Boolean),
          avatar:profile.avatar_url || '', rank:levelTitle(playerLevel), level:playerLevel, xp,
          faction:affiliations.map(row => row.faction).join(' · ') || 'Independent', factionMemberships:affiliations,
          game:[...new Set(affiliations.map(row => row.game).filter(Boolean))].join(' · ') || (profile.favorite_games || []).join(' · ') || 'Multi-game', favoriteGames:Array.isArray(profile.favorite_games)?profile.favorite_games:[],
          bio:profile.bio || 'Arcade player.', online:Boolean(profile.show_online), createdAt:profile.created_at, equippedCosmetics:profile.equipped_cosmetics||{}
        };
      });
      liveMemberDirectoryState = 'ready';
    } catch (error) {
      liveMemberDirectory = [];
      liveMemberDirectoryState = 'error';
      console.warn('Member directory could not load:', error.message);
    }
    renderMembers(query);
    renderFactionRosters();
    renderGuildProgression();
    renderPlatformChat();
    if(document.getElementById('page-admin')?.classList.contains('active')&&can(currentStaffRole(),'manageMembers'))renderAdminMembers(document.getElementById('admin-member-search')?.value||'');
  }
  function levelFor(xp) {
    const ranges = [[0,1],[100,2],[250,3],[450,4],[700,5],[1000,6],[1350,7],[1750,8],[2200,9],[2700,10],[3250,11],[3500,12],[3650,13],[3800,14],[3925,15],[4025,16],[4125,17],[4250,18],[5000,19],[6000,20],[7000,21],[8000,22],[9000,23],[10000,24],[11000,25],[12000,26],[13000,27],[14000,28],[15000,29],[16000,30],[17500,31],[19000,32],[20500,33],[22000,34],[23500,35],[25000,36],[26500,37],[28000,38],[29500,39],[31000,40],[32500,41],[34000,42],[35500,43],[37000,44],[38500,45],[40000,46],[41500,47],[43000,48],[44500,49],[46000,50]];
    let level = 1, floor = 0, ceiling = 100;
    for (const [threshold, l] of ranges) { if (xp >= threshold) { floor = threshold; level = l; } else { ceiling = threshold; break; } }
    if (level >= 50) ceiling = floor + 10000;
    return { level, floor, ceiling };
  }
  function levelTitle(level) { return level >= 50 ? 'Arcade Legend' : level >= 30 ? 'Champion' : level >= 20 ? 'Elite' : level >= 10 ? 'Veteran' : level >= 5 ? 'Arcade Regular' : 'Player'; }
  function progress() { const row = levelFor(data.xp); return { ...row, percent: Math.max(0, Math.min(100, Math.round(((data.xp - row.floor) / Math.max(1, row.ceiling - row.floor)) * 100))) }; }
  function esc(value = '') { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function staffRecord(username) { return (data.staffAccess || []).find(person => String(person.username || '').toLowerCase() === String(username || '').trim().toLowerCase()) || null; }
  function hasAccount() { return databaseMode ? Boolean(data.currentUserId) && !googleProfileSetupRequired && !isNewPlayerPreview() : Boolean(data.accountCreated); }
  function currentStaffRole(){return staffRecord(data.profile.display)?.role||(moderatorAssignmentsFor(data.profile.display).length?'Moderator':'');}
  function staffBadgeName(role) { return ({Owner:'Founder',Administrator:'Administrator',Moderator:'Moderator','Content Manager':'Content Creator'})[role] || ''; }
  function staffRoleCode(role){return ({Owner:'VA-OWNER',Administrator:'VA-ADMIN',Moderator:'VA-MOD-SCOPED','Content Manager':'VA-CONTENT'})[role]||'VA-PLAYER';}
  function permissionsFor(role) { return ({Owner:['manageStaff','manageModerators','staffNotes','manageMembers','reviewClaims','reviewPremium','reviewCommunity','manageFactions','editContent'],Administrator:['manageModerators','staffNotes','manageMembers','reviewClaims','reviewPremium','reviewCommunity','manageFactions','editContent'],Moderator:[],'Content Manager':['editContent']})[role] || []; }
  function can(role, permission) { const scopes=moderatorAssignmentsFor(data.profile.display).map(item=>item.scope);if(permissionsFor(role).includes(permission))return true;if(role!=='Moderator')return false;if(permission==='staffNotes')return scopes.includes('staff-notes');if(permission==='manageMembers')return scopes.some(scope=>['website','platform-chat'].includes(scope)||scope.startsWith('faction:'));if(permission==='reviewClaims')return scopes.includes('review-claims')||scopes.some(scope=>scope.startsWith('faction:'));if(permission==='reviewPremium')return scopes.includes('review-premium');if(permission==='reviewCommunity')return scopes.includes('review-community');return false; }
  function premiumApplicationFor(username) { return [...(data.premiumApplications || [])].reverse().find(item => item.username.toLowerCase() === String(username || '').trim().toLowerCase()) || null; }
  function moderatorAssignmentsFor(username){return (data.moderatorAssignments||[]).filter(item=>item.username.toLowerCase()===String(username||'').trim().toLowerCase());}
  const platformModeratorBadgeNames=['Twitch Mod','Kick Mod','TikTok Mod','YouTube Mod'];
  function moderatorBadgesFor(username){const scopes=new Set(moderatorAssignmentsFor(username).map(item=>item.scope));const badges=[['twitch','Twitch Mod'],['kick','Kick Mod'],['tiktok','TikTok Mod'],['youtube','YouTube Mod']].filter(([scope])=>scopes.has(scope)).map(([,label])=>label);if(['website','platform-chat','discord'].some(scope=>scopes.has(scope)))badges.push('Community Moderator');return badges;}
  function isNewPlayerPreview() { return Boolean(previewOriginalProfile); }
  function setNewPlayerPreview(enabled) {
    if (enabled && !isNewPlayerPreview()) { previewOriginalProfile = structuredClone(data.profile); previewOriginalXp = { xp:data.xp, spendableXp:data.spendableXp, wallet:data.wallet, level:data.level, badges:[...data.badges] }; data.profile = { ...defaults.profile, display:'NewPlayer', bio:'New to Volks Arcade.', favoriteGames:'', discord:'', twitch:'', kick:'', youtube:'', steam:'', tiktok:'', instagram:'', public:true, online:false, avatar:'',logo:'',banner:'' }; data.xp=0; data.spendableXp=0; data.wallet=0; data.accountCreated=false; data.level=1; data.badges=[]; }
    else if (!enabled && isNewPlayerPreview()) { data.profile=previewOriginalProfile; Object.assign(data,previewOriginalXp); data.accountCreated=true; previewOriginalProfile=null; previewOriginalXp=null; }
    const button=document.getElementById('preview-player-button'); if(button){button.hidden=!staffRecord(data.profile.display)&&!isNewPlayerPreview();button.textContent=isNewPlayerPreview()?'EXIT NEW PLAYER PREVIEW':'PREVIEW AS NEW PLAYER';}
    document.body.classList.toggle('new-player-preview',isNewPlayerPreview());
    let banner=document.getElementById('new-player-preview-banner');
    if(isNewPlayerPreview()&&!banner){banner=document.createElement('div');banner.id='new-player-preview-banner';banner.className='preview-mode-banner';banner.innerHTML='<span>NEW PLAYER VIEW · Premium is locked until staff approval</span><button type="button" id="exit-new-player-preview">EXIT PREVIEW</button>';document.querySelector('.page-wrap').prepend(banner);banner.querySelector('button').addEventListener('click',()=>setNewPlayerPreview(false));}
    if(!isNewPlayerPreview())banner?.remove();
    update();
    const current=document.querySelector('.page.active')?.id?.replace('page-',''); if(current==='admin'&&isNewPlayerPreview())route('home');
  }
  function isDonationApplication(item){return item?.kind==='donation'||/donat(or|ion)/i.test(String(item?.type||''));}
  function hasApprovedDonation(username){return (data.premiumApplications||[]).some(item=>item.username.toLowerCase()===String(username||'').trim().toLowerCase()&&item.status==='approved'&&isDonationApplication(item));}
  const vaPlusTiers=[{level:1,name:'Arcade Supporter',threshold:0,coins:100,xp:50},{level:2,name:'Crew Supporter',threshold:25,coins:250,xp:125},{level:3,name:'Arcade Insider',threshold:50,coins:500,xp:250},{level:4,name:'Founders Circle',threshold:100,coins:1000,xp:500},{level:5,name:'Arcade Legend',threshold:250,coins:2500,xp:1250}];
  function supporterProgress(username){const key=String(username||'').trim().toLowerCase(),approved=(data.premiumApplications||[]).filter(item=>String(item.username||'').trim().toLowerCase()===key&&item.status==='approved'),donations=approved.filter(isDonationApplication),total=donations.reduce((sum,item)=>sum+Math.max(0,Number(item.amountGbp??item.amount)||0),0),hasSupport=approved.some(item=>!isDonationApplication(item))||donations.length>0,level=total>=250?5:total>=100?4:total>=50?3:total>=25?2:hasSupport?1:0,next=vaPlusTiers[level]||null,floor=level===0?0:(vaPlusTiers[level-1]?.threshold||0),nextThreshold=next?.threshold??null,progress=level>=5?100:level===0?0:Math.max(0,Math.min(100,((total-floor)/(nextThreshold-floor))*100)),remaining=nextThreshold===null?0:Math.max(0,nextThreshold-total);return{level,total,hasSupport,progress,nextThreshold,nextLevel:next?.level??null,nextName:next?.name??null,nextCoins:next?.coins??0,nextXp:next?.xp??0,remaining};}
  function supporterTier(username){const p=supporterProgress(username);return p.level?'VA Plus Tier '+p.level:'';}
  const arcadeGameNames={snake:'Snake',ladders:'Snakes & Ladders',tetris:'Tetris',checkers:'Checkers','connect-four':'Connect 4',noughts:'Noughts & Crosses',chess:'Chess',dino:'Dino Run','flappy-bird':'Flappy Bird',pong:'Pong',breakout:'Breakout',pacman:'Pac-Man'};
  function weeklyGameAchievementLabels(rows){return (Array.isArray(rows)?rows:[]).filter(row=>Number(row.streak_weeks)>0).map(row=>Number(row.streak_weeks)+' Week'+(Number(row.streak_weeks)===1?'':'s')+' Streak · '+(arcadeGameNames[row.game_key]||String(row.game_key||'Arcade').replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase())));}
  function profileBadgeList() { const assigned = staffRecord(data.profile.display), extra = assigned ? staffBadgeName(assigned.role) : '', tier=supporterTier(data.profile.display),shopBadges=rewardCatalog.filter(item=>item.kind==='badge'&&ownsReward(item)&&data.equipped.badge===item.id).map(item=>item.name); return [...new Set([...data.badges,...weeklyGameAchievementLabels(weeklyGameAchievements),...[extra,tier&&'VA Plus',tier].filter(Boolean),...liveSocialBadges.map(row=>row.provider==='twitch'?'Twitch Supporter':row.provider==='youtube'?'YouTube Supporter':row.provider==='kick'?'Kick Supporter':null).filter(Boolean),...(hasApprovedDonation(data.profile.display)?['Donator']:[]),...moderatorBadgesFor(data.profile.display),...shopBadges])]; }
  function showToast(message) {
    const toast = document.getElementById('toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 6000);
  }
  function route(name) {
    const publicRoutes = ['home','content','store'];
    if (databaseMode && googleProfileSetupRequired && !publicRoutes.includes(name)) { openModal('google-profile'); showToast('Finish your player profile to unlock your account.'); return; }
    if (!publicRoutes.includes(name) && !hasAccount()) { history.replaceState(null, '', '#home'); route('home'); openModal('auth','signup'); showToast('Create an account or sign in to open that area.'); return; }
    const accessRole=currentStaffRole();
    if (name === 'admin' && (isNewPlayerPreview() || (!['Owner','Administrator','Moderator'].includes(accessRole)&&!moderatorAssignmentsFor(data.profile.display).length))) { history.replaceState(null, '', '#home'); route('home'); showToast('Admin preview is limited to assigned moderators, admins and the owner.'); return; }
    if (name === 'members' && !can(currentStaffRole(), 'manageMembers')) { history.replaceState(null, '', '#home'); route('home'); showToast('The member directory is limited to authorised staff.'); return; }
    if (name !== 'home' && name !== 'admin' && accessRole !== 'Owner' && (siteConfiguration.status === 'maintenance' || siteConfiguration.maintenance?.[name])) { history.replaceState(null, '', '#home'); route('home'); showToast(siteConfiguration.statusMessage || `${name.toUpperCase()} is under maintenance. Please check back soon.`); return; }
    const sanction=data.memberOverrides[data.profile.display]||{},suspended=sanction.status==='suspended'&&sanction.endsAt&&new Date(sanction.endsAt).getTime()>Date.now();if(sanction.status==='banned'&&name!=='admin'){showToast('This account is banned from the platform.');return;}if(suspended&&(sanction.categories||[]).some(category=>category==='platform'&&name==='platform'||category==='chat'&&name==='platform'||category===name)){showToast(`Access to ${name} is suspended until ${new Date(sanction.endsAt).toLocaleString('en-GB')}.`);return;}
    document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === `page-${name}`));
    document.querySelectorAll('[data-route]').forEach(b => b.classList.toggle('active', b.dataset.route === name));
    const labels = {home:'HOME', content:'CONTENT', arcade:'ARCADE', store:'VA STORE', community:'COMMUNITY', platform:'PLATFORM CHAT', guilds:'GUILDS / ORGS', members:'MEMBERS', profile:'PLAYER PROFILE', socials:'SOCIALS', premium:'PREMIUM', admin:'ADMIN PREVIEW'};
    document.getElementById('page-title').textContent = labels[name] || 'HOME';
    history.replaceState(null, '', `#${name}`);
    closeSidebar();
    window.scrollTo({ top: 0, behavior: data.settings.reducedMotion ? 'instant' : 'smooth' });
    if (name === 'members') { renderMembers(); if(databaseMode&&data.currentUserId)refreshMemberDirectory(); }
    if (name === 'guilds' && databaseMode && data.currentUserId) refreshMemberDirectory();
    if (name === 'community' || name === 'arcade') { renderChallenges(); if(databaseMode&&data.currentUserId)refreshLiveChallenges(); }
    if (name === 'platform') { renderPlatformChat(); if(databaseMode&&data.currentUserId) { refreshMemberDirectory(); refreshLiveChat(data.activeChatRoom); } }
    if (name === 'profile') updateProfilePage();
    if (name === 'home' || name === 'arcade') { refreshWeeklyLeaderboard(); if(name==='arcade'){refreshMonthlyArcadeBoards();refreshWeeklyArcadeGameLeaderboard();} if(databaseMode&&data.currentUserId)refreshMemberDirectory(); }
    if (name === 'admin') { if(databaseMode&&can(currentStaffRole(),'manageMembers'))refreshMemberDirectory(); renderAdminFactions(); renderAdminClaims(); renderPremiumClaims(); renderCommunityXpClaims(); renderAdminStaff(); renderAdminModerators(); renderAdminNotes(); renderAdminMembers(); applyAdminPermissions(); if(databaseMode&&data.currentUserId){refreshBackendAdminData();refreshAdminChatData();} }
    if (name === 'premium') { renderPremiumAccess(); renderSupportOptions(); renderPaypalSubscription(); void renderPremiumTierCheckout(); }
    if (name === 'store') { renderRewardShop(); void renderCoinCheckout(); if(databaseMode&&data.currentUserId)void renderCoinLedger(); }
  }
  function updateNotificationBadge() {
    const button=document.getElementById('notification-button'),badge=button?.querySelector('.notification-count');
    if(!button||!badge)return;
    if(databaseMode&&!data.currentUserId){badge.hidden=true;badge.textContent='0';button.setAttribute('aria-label','Notifications');button.title='Notifications';return;}
    const username=String(data.profile?.display||'').trim().toLowerCase();
    const unread=(data.notifications||[]).filter(note=>note.type==='pin'&&String(note.username||'').trim().toLowerCase()===username&&!note.read).length+(data.databaseNotifications||[]).filter(note=>!note.read_at).length+(data.adminAttention||[]).reduce((total,item)=>total+Number(item.count||0),0);
    badge.textContent=unread>99?'99+':String(unread);
    badge.hidden=unread===0;
    button.setAttribute('aria-label',unread?`Notifications, ${unread} unread`:'Notifications');
    button.title=unread?`Notifications (${unread} unread)`:'Notifications';
  }
  function update() {
    const p = data.profile, lv = progress(), title = levelTitle(lv.level);
    const authenticated=hasAccount(), staffRole=currentStaffRole(), staffVisible=authenticated&&(['Owner','Administrator','Moderator'].includes(staffRole)||moderatorAssignmentsFor(p.display).length>0), memberVisible=authenticated&&can(staffRole,'manageMembers');
    const socialConnectPanel=document.getElementById('social-connect-profile');if(socialConnectPanel)socialConnectPanel.hidden=!authenticated;
    document.querySelectorAll('[data-store-account-only]').forEach(section=>section.hidden=!authenticated);
    const storeGate=document.getElementById('store-account-gate');if(storeGate)storeGate.hidden=authenticated;
    document.querySelectorAll('.auth-button:not(#signout-button):not(#preview-player-button)').forEach(button=>button.hidden=authenticated);
    document.getElementById('signout-button').hidden=!authenticated;
    const publicRoutes=['home','content','store'];
    document.querySelectorAll('[data-route]').forEach(button=>{const page=button.dataset.route;button.hidden=authenticated?(page==='members'&&!memberVisible||page==='admin'&&!staffVisible):!publicRoutes.includes(page);});
    document.getElementById('messages-button').hidden=!authenticated;
    document.getElementById('notification-button').hidden=!authenticated;
    updateNotificationBadge();
    document.getElementById('top-wallet').hidden=!authenticated;
    document.getElementById('top-profile').hidden=!authenticated;
    document.getElementById('open-profile').hidden=!authenticated;
    document.body.classList.toggle('staff-authorized',staffVisible);
    document.body.classList.toggle('account-authorized',authenticated);
    const playerOverview=document.querySelector('.welcome-panel');if(playerOverview)playerOverview.hidden=!authenticated;
    const contactOverview=document.getElementById('home-contact-panel');if(contactOverview)contactOverview.hidden=authenticated;
    document.getElementById('side-name').textContent = authenticated ? p.display.toUpperCase() : '';
    document.getElementById('side-level').textContent = lv.level;
    document.getElementById('welcome-name').textContent = p.display.split(/[ _]/)[0] || 'Player';
    document.getElementById('home-display-name').textContent = p.display.toUpperCase();
    document.getElementById('home-level-label').textContent = `LEVEL ${lv.level}`;
    document.getElementById('home-level-title').textContent = title.toUpperCase();
    document.getElementById('xp-current').textContent = num(data.xp);
    const xpThreshold = document.querySelector('#xp-current + small');
    if (xpThreshold) xpThreshold.textContent = `/ ${num(lv.ceiling)} XP`;
    document.getElementById('xp-fill').style.width = `${lv.percent}%`;
    document.getElementById('next-level-copy').textContent = `${num(Math.max(0, lv.ceiling - data.xp))} XP TO LEVEL ${lv.level + 1}`;
    document.getElementById('stat-achievements').textContent = String(profileBadgeList().length).padStart(2, '0');
    document.getElementById('side-level').parentElement.innerHTML = `<span class="tiny-dot"></span> Level <span id="side-level">${lv.level}</span> · ${esc(title)}`;
    ['home-avatar','top-profile','profile-avatar'].forEach(id => { const el = document.getElementById(id); if (!el) return; const avatar=p.logo||p.avatar; if (avatar) { el.style.backgroundImage = `url("${avatar}")`; el.style.backgroundSize = 'cover'; el.textContent = ''; } else { el.style.backgroundImage = ''; el.textContent = (p.display[0] || 'V').toUpperCase(); } });
    document.getElementById('guild-global-level').textContent = `LVL ${lv.level}`;
    document.getElementById('guild-global-summary').innerHTML = `${esc(title.toUpperCase())} · <b>${num(data.xp)} XP</b>`;
    document.getElementById('guild-global-radial-level').innerHTML = `LEVEL<br/>${lv.level}`;
    document.getElementById('profile-level').textContent = lv.level;
    document.getElementById('profile-xp').textContent = num(data.xp);
    document.getElementById('profile-coins').textContent = num(data.wallet);
    const topWallet=document.getElementById('top-wallet-balance');if(topWallet)topWallet.textContent=num(data.wallet);
    document.getElementById('profile-bio').textContent = p.bio || 'Arcade player.';
    document.getElementById('profile-display-name').textContent = p.display.toUpperCase();
    document.getElementById('profile-badges').textContent = String(profileBadgeList().length).padStart(2, '0');
    document.querySelector('.profile-badges .muted-label').textContent = `${profileBadgeList().length.toString().padStart(2,'0')} UNLOCKED`;
    const profileCard = document.querySelector('.profile-level');
    profileCard.querySelector('.level-title').innerHTML = `${esc(title.toUpperCase())}<small>YOUR GLOBAL LEVEL FOLLOWS YOU ACROSS EVERY GAME.</small>`;
    profileCard.querySelector('.xp-track i').style.width = `${lv.percent}%`;
    profileCard.querySelector('.xp-foot').innerHTML = `<span>LEVEL ${lv.level}</span><span>${num(Math.max(0, lv.ceiling - data.xp))} XP TO LEVEL ${lv.level + 1}</span>`;
    const coinBalance=document.getElementById('store-coin-balance');if(coinBalance)coinBalance.textContent=num(data.wallet);
    const spendableBalance=document.getElementById('store-spendable-xp');if(spendableBalance)spendableBalance.textContent=num(data.spendableXp);
    const previewButton=document.getElementById('preview-player-button');if(previewButton){previewButton.hidden=!staffVisible;previewButton.textContent=isNewPlayerPreview()?'EXIT NEW PLAYER PREVIEW':'PREVIEW AS NEW PLAYER';}
    renderProfileSocials(); renderProfileBanner(); renderBadges(); renderFaves(); updateGameBestLabels(); renderProfileFactions(); renderPremiumAccess(); renderSupportOptions(); renderPaypalSubscription(); renderSteamSocial(); renderCreatorSocials(); renderCommunityMissions(); renderFactionApplyNotices(); renderRewardShop(); applyProfileCosmetics();
    renderPlatformChat();renderSanctions();renderAdminChatReview();applySiteConfiguration();
  }
  function renderSteamSocial(){const card=document.getElementById('social-steam');if(!card)return;const raw=String(data.profile.steam||'').trim();let url='';try{const parsed=new URL(raw);if(parsed.protocol==='https:')url=parsed.href;}catch{}card.classList.toggle('social-unlinked',!url);card.href=url||'#';card.setAttribute('aria-disabled',String(!url));card.querySelector('.social-handle').textContent=url?url.replace(/^https?:\/\//,'').replace(/\/$/,''):'ADD PROFILE URL IN EDIT PROFILE';card.querySelector('.social-out').textContent=url?'↗':'—';if(url){card.target='_blank';card.rel='noreferrer';}else{card.removeAttribute('target');card.removeAttribute('rel');}}
  function renderCreatorSocials(){
    const platforms=[['twitch','twitch.tv'],['kick','kick.com'],['youtube','youtube.com']];
    for(const [key,host] of platforms){
      const card=document.getElementById(`social-${key}`);if(!card)continue;
      const raw=String(data.profile[key]||'').trim();let url='';
      try{const parsed=new URL(raw),domain=parsed.hostname.toLowerCase();if(parsed.protocol==='https:'&&(domain===host||domain.endsWith(`.${host}`)))url=parsed.href;}catch{}
      card.classList.toggle('social-unlinked',!url);card.setAttribute('aria-disabled',String(!url));
      if(url){card.href=url;card.target='_blank';card.rel='noopener noreferrer';}else{card.removeAttribute('href');card.removeAttribute('target');card.removeAttribute('rel');}
      card.querySelector('.social-handle').textContent=url?url.replace(/^https?:\/\//,'').replace(/\/$/,''):'ADD CHANNEL URL IN EDIT PROFILE';
      card.querySelector('.social-out').textContent=url?'↗':'—';
    }
  }
  function renderProfileSocials(){
    const host=document.getElementById('profile-social-links');if(!host)return;
    const links=[['Discord','◉','https://discord.gg/SGgerQV24V'],['Twitch','◉',data.profile.twitch],['Kick','▶',data.profile.kick],['YouTube','▷',data.profile.youtube],['TikTok','♪',data.profile.tiktok],['Instagram','◎',data.profile.instagram],['Steam','S',data.profile.steam]];
    host.innerHTML=links.map(([name,icon,raw])=>{let url='';try{const parsed=new URL(String(raw||''));if(parsed.protocol==='https:')url=parsed.href;}catch{}return url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(name)} profile" title="${esc(name)}"><span>${icon}</span><small>${esc(name)}</small></a>`:'';}).join('');
  }
  function normalizedBannerPosition(value){const x=Number(value?.x),y=Number(value?.y);return {x:Math.max(0,Math.min(100,Number.isFinite(x)?x:50)),y:Math.max(0,Math.min(100,Number.isFinite(y)?y:50))};}
  function safeProfileBannerUrl(value){const raw=String(value||'');if(/^data:image\/(?:png|jpeg|webp);base64,/i.test(raw))return raw;try{const url=new URL(raw);return url.protocol==='https:'&&url.hostname.endsWith('.supabase.co')?url.href:'';}catch{return '';}}
  function renderProfileBanner(){const cover=document.querySelector('.profile-cover');if(!cover)return;const url=safeProfileBannerUrl(data.profile.banner),position=normalizedBannerPosition(data.profile.bannerPosition);cover.style.backgroundImage=url?`linear-gradient(100deg,rgba(10,11,15,.9),rgba(10,11,15,.44)),url(${JSON.stringify(url)})`:'';cover.style.backgroundPosition=`${position.x}% ${position.y}%`;cover.classList.toggle('custom-profile-banner',Boolean(url));cover.classList.toggle('has-neon-banner',data.equipped?.banner==='neon-banner');}
  function communityMissionCatalog(){return [{id:'discord',name:'Join Volks Arcade Discord',platform:'Discord',xp:750,proofKey:'discord',href:'https://discord.gg/SGgerQV24V'},{id:'instagram',name:'Follow Volks Arcade',platform:'Instagram',xp:500,proofKey:'instagram',href:'https://www.instagram.com/volksarcade/'},{id:'tiktok',name:'Follow Volks Arcade',platform:'TikTok',xp:500,proofKey:'tiktok',href:'https://www.tiktok.com/@volksarcade'},{id:'twitch',name:'Follow the stream',platform:'Twitch',xp:500,proofKey:'twitch'},{id:'kick',name:'Follow the stream',platform:'Kick',xp:500,proofKey:'kick'},{id:'youtube',name:'Subscribe to the channel',platform:'YouTube',xp:500,proofKey:'youtube'},{id:'steam',name:'Connect with Volks Arcade',platform:'Steam',xp:500,proofKey:'steam'}];}
  const rewardCatalog = [
    {id:'custom-logo-slot',name:'Custom profile logo slot',cost:150,level:5,kind:'unlock',icon:'◎',description:'Unlock a personal image upload for your profile logo.',unlockOnly:true},
    {id:'crimson-frame',name:'Crimson Profile Frame',cost:90,level:5,kind:'frame',icon:'◈',description:'A red-lit frame for your player card.'},
    {id:'custom-banner-slot',name:'Custom banner upload slot',cost:300,level:10,kind:'unlock',icon:'▰',description:'Unlock a personal banner image for your profile.',unlockOnly:true},
    {id:'arcade-regular-badge',name:'Arcade Regular Badge',cost:200,level:10,kind:'badge',icon:'✦',description:'A permanent badge displayed on your profile.'},
    {id:'neon-banner',name:'Neon Signal Banner',cost:300,level:12,kind:'banner',icon:'⌁',description:'Adds a bright cyan and crimson signal glow to your profile banner.'},
    {id:'faction-insignia',name:'Faction Insignia',cost:400,level:15,kind:'badge',icon:'⚑',description:'Show a special community insignia on your profile.'},
    {id:'champion-title',name:'Champion Title',cost:600,level:20,kind:'title',icon:'★',description:'A Champion title shown under your display name.'},
    {id:'legendary-effect',name:'Legendary Profile Effect',cost:950,level:30,kind:'effect',icon:'⬡',description:'An animated red aura for your profile card.'}
  ];
  function ownsReward(item){return (item.id==='crimson-frame'&&progress().level>=5)||data.owned.includes(item.id)||data.owned.some(value=>String(value).toLowerCase()===item.name.toLowerCase()||String(value).toLowerCase()===item.id.replace(/-/g,' '));}
  function renderRewardShop(){
    const host=document.getElementById('store-catalog');if(host)host.innerHTML=rewardCatalog.map(item=>{const owned=ownsReward(item),equipped=data.equipped[item.kind]===item.id,unlocked=progress().level>=item.level;const action=owned?(item.unlockOnly?'<button class="buy-button equipped" disabled>SLOT READY ✓</button>':`<button class="buy-button ${equipped?'equipped':''}" data-equip-reward="${item.id}" ${equipped?'disabled':''}>${equipped?'UNEQUIP':'EQUIP'}${equipped?' ✓':' ↗'}</button>`):unlocked?`<button class="buy-button" data-buy-reward="${item.id}">${num(item.cost)} VA COINS <b>↗</b></button>`:`<button class="buy-button locked" data-level-lock="${item.level}">LEVEL ${item.level} 🔒</button>`;return `<div class="reward-row"><span class="reward-icon">${item.icon}</span><span><b>${esc(item.name)}</b><small>${item.unlockOnly?'PROFILE SLOT':'COSMETIC'} · REQUIRES LEVEL ${item.level} · ${esc(item.description)}</small></span>${action}</div>`;}).join('');
    const old=document.querySelector('.profile-main .rewards-card');if(old){old.querySelector('.eyebrow').textContent='VA STORE';old.querySelector('h3').innerHTML='Personalise your <em>player card.</em>';const ownedCosmetics=rewardCatalog.filter(item=>!item.unlockOnly&&ownsReward(item));
      old.querySelector('.reward-list').innerHTML='<div class="profile-store-shortcut"><span>◈</span><p>Equip and remove unlocked profile cosmetics here. They also appear on your public player card.</p></div><div class="profile-cosmetic-manager">'+(ownedCosmetics.length?ownedCosmetics.map(item=>{const equipped=data.equipped?.[item.kind]===item.id;return '<div class="profile-cosmetic-control"><span class="profile-cosmetic-icon">'+esc(item.icon)+'</span><span class="profile-cosmetic-copy"><b>'+esc(item.name)+'</b><small>'+(equipped?'CURRENTLY EQUIPPED':'UNLOCKED · '+esc(item.kind.toUpperCase()))+'</small></span><button type="button" class="profile-cosmetic-toggle '+(equipped?'is-equipped':'')+'" data-equip-reward="'+esc(item.id)+'">'+(equipped?'UNEQUIP ✓':'EQUIP ↗')+'</button></div>';}).join(''):'<p class="profile-cosmetic-empty">No equipable cosmetics unlocked yet.</p>')+'<button type="button" class="button button-secondary profile-cosmetic-store-link" data-go="store">BROWSE COSMETICS & UNLOCKS ↗</button></div>';old.querySelector('.demo-note').textContent='Exchange spendable XP for VA Coins in the store. Your global level stays the same.';}
  }
  async function renderCoinLedger(){
    const host=document.getElementById('store-coin-history');if(!host)return;
    if(!databaseMode||!data.currentUserId){host.innerHTML='<p class="demo-note">Sign in to view your private wallet activity.</p>';return;}
    host.innerHTML='<p class="demo-note">Loading wallet activity…</p>';
    try{
      const backend=await window.VABackendReady,rows=await backend.coinLedger(data.currentUserId);
      if(!rows.length){host.innerHTML='<p class="demo-note">No VA Coin activity yet. Exchange spendable XP to add coins to your wallet.</p>';return;}
      host.innerHTML='<div class="staff-notes-list">'+rows.map(row=>{
        const earned=Number(row.amount)>0,source=row.source==='xp-exchange'?'XP exchanged':row.source==='store-purchase'?'Store purchase':row.source==='paypal-purchase'?'PayPal top-up':'Wallet adjustment';
        const when=new Date(row.created_at).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});
        return '<div class="admin-staff-row"><span><b>'+esc(source)+'</b><small>'+esc(when)+'</small></span><b style="color:'+(earned?'var(--cyan)':'var(--red)')+'">'+(earned?'+':'−')+num(Math.abs(Number(row.amount)))+' VA Coins</b></div>';
      }).join('')+'</div>';
    }catch(error){host.innerHTML='<p class="demo-note">Wallet activity could not be loaded right now.</p>';console.warn('Coin activity unavailable:',error.message);}
  }
  let paypalCoinSdkPromise=null,paypalCoinRenderedClient='';
  function loadPaypalCoinSdk(clientId,mode){
    if(window.paypal&&paypalCoinRenderedClient===clientId)return Promise.resolve(window.paypal);
    const subscriptionSdk=document.getElementById('paypal-subscription-sdk');
    if(window.paypal&&!document.getElementById('paypal-coin-sdk')){
      if(subscriptionSdk)throw new Error('Reload this page before starting a one-time PayPal checkout.');
      return Promise.resolve(window.paypal);
    }
    if(paypalCoinSdkPromise)return paypalCoinSdkPromise;
    paypalCoinSdkPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.id='paypal-coin-sdk';
      script.src=(mode==='sandbox'?'https://www.sandbox.paypal.com/sdk/js':'https://www.paypal.com/sdk/js')+'?client-id='+encodeURIComponent(clientId)+'&currency=GBP&intent=capture&components=buttons';
      script.async=true;
      script.addEventListener('load',()=>resolve(window.paypal),{once:true});
      script.addEventListener('error',()=>{paypalCoinSdkPromise=null;reject(new Error('PayPal checkout could not load.'));},{once:true});
      document.head.append(script);
    });
    return paypalCoinSdkPromise;
  }
  async function renderCoinCheckout(){
    const status=document.getElementById('coin-checkout-status'),badge=document.getElementById('coin-checkout-badge');
    const keys=['starter','popular','bundle'];
    const buttons=()=>keys.map(key=>document.querySelector('[data-coin-pack="'+key+'"]')).filter(Boolean);
    if(!databaseMode||!data.currentUserId){
      if(status)status.textContent='Sign in to buy VA Coins. Your XP exchange and wallet activity are private to your account.';
      if(badge)badge.textContent='SIGN IN REQUIRED';
      buttons().forEach(button=>{button.disabled=false;button.textContent='SIGN IN TO BUY';});
      return;
    }
    try{
      const backend=await window.VABackendReady,setup=await backend.coinCheckoutStatus();
      if(!setup?.ready||!setup.clientId){
        const merchantRequired=setup?.reason==='paypal_merchant_id_required';
        const merchantInvalid=setup?.reason==='paypal_merchant_id_invalid';
        if(status)status.textContent=merchantRequired?'Live checkout stays disabled until PAYPAL_MERCHANT_ID is set in Supabase to the 13-character merchant ID for the same PayPal business as the Live app. No payment is taken until that seller is verified.':merchantInvalid?'PAYPAL_MERCHANT_ID must be the valid 13-character merchant ID for the PayPal business that owns the Live REST app. Checkout remains disabled until it is corrected.':'PayPal checkout needs your PayPal REST App credentials in Supabase before anyone can pay. No payment is taken until server verification is ready.';
        if(badge)badge.textContent=merchantRequired||merchantInvalid?'MERCHANT CHECK REQUIRED':'PAYPAL SETUP REQUIRED';
        buttons().forEach(button=>{button.disabled=true;button.textContent='SETUP REQUIRED';});
        return;
      }
      const sandbox=String(setup.mode||'').toLowerCase()!=='live';
      if(status)status.textContent=sandbox?'PayPal Sandbox checkout is ready for TEST transactions only. No real-money purchases are available until PayPal Live credentials are configured. Test captures add test coins only.':'Live PayPal checkout is ready. Pack prices and coin amounts are fixed on the server; coins are added only after PayPal confirms capture.';
      if(badge)badge.textContent=sandbox?'SANDBOX · TEST ONLY':'PAYPAL LIVE';
      const sdk=await loadPaypalCoinSdk(setup.clientId,setup.mode);
      if(!sdk?.Buttons)throw new Error('PayPal checkout buttons are unavailable.');
      for(const key of keys){
        let mount=document.getElementById('paypal-coin-'+key);
        if(!mount){
          const button=document.querySelector('[data-coin-pack="'+key+'"]');if(!button)continue;
          mount=document.createElement('div');mount.id='paypal-coin-'+key;button.replaceWith(mount);
        }
        if(mount.dataset.rendered==='true')continue;
        mount.dataset.rendered='true';
        sdk.Buttons({
          style:{shape:'pill',layout:'vertical',label:'paypal'},
          createOrder:async()=>{const result=await backend.createCoinOrder(key);if(!result?.orderId)throw new Error('PayPal did not create an order.');return result.orderId;},
          onApprove:async details=>{
            try{
              const result=await backend.captureCoinOrder(details.orderID);
              await refreshBackendWallet(backend);await renderCoinLedger();
              showToast(num(result.coins||0)+' VA Coins added to your wallet.');
            }catch(error){showToast(error.message||'Payment confirmation is pending. Reload the store to check your wallet.');}
          },
          onCancel:()=>showToast('PayPal checkout was cancelled. No VA Coins were charged.'),
          onError:error=>{console.warn('PayPal checkout error:',error?.message||'unknown');showToast('PayPal could not complete checkout. Please try again.');}
        }).render('#'+mount.id).catch(error=>{mount.dataset.rendered='';console.warn('PayPal button render failed:',error.message);showToast('PayPal checkout could not load.');});
      }
      paypalCoinRenderedClient=setup.clientId;
    }catch(error){
      if(status)status.textContent='PayPal checkout is temporarily unavailable. No payment has been taken.';
      if(badge)badge.textContent='CHECKOUT UNAVAILABLE';
      console.warn('VA Coin checkout setup unavailable:',error.message);
      buttons().forEach(button=>{button.disabled=true;button.textContent='CHECKOUT UNAVAILABLE';});
    }
  }
  function applyProfileCosmetics(){
    const cover=document.querySelector('.profile-cover');if(!cover)return;
    const frame=rewardCatalog.find(item=>item.id===data.equipped.frame),banner=rewardCatalog.find(item=>item.id===data.equipped.banner),effect=rewardCatalog.find(item=>item.id===data.equipped.effect),title=rewardCatalog.find(item=>item.id===data.equipped.title);
    cover.classList.toggle('has-crimson-frame',Boolean(frame));cover.classList.toggle('has-neon-banner',Boolean(banner));cover.classList.toggle('has-legendary-effect',Boolean(effect));
    let titleTag=document.getElementById('equipped-profile-title');if(title&&!titleTag){titleTag=document.createElement('small');titleTag.id='equipped-profile-title';titleTag.className='equipped-profile-title';document.getElementById('profile-bio').after(titleTag);}if(titleTag){titleTag.textContent=title?title.name:'';titleTag.hidden=!title;}
    const equipped=rewardCatalog.filter(item=>!item.unlockOnly&&data.equipped[item.kind]===item.id);let display=document.getElementById('equipped-profile-cosmetics');
    if(equipped.length&&!display){display=document.createElement('div');display.id='equipped-profile-cosmetics';display.className='profile-equipped-cosmetics own-profile-cosmetics';const anchor=titleTag||document.getElementById('profile-bio');anchor?.after(display);}
    if(display){display.innerHTML=equipped.length?'<small>EQUIPPED</small>'+equipped.map(item=>'<span>'+esc(item.icon)+' '+esc(item.name)+'</span>').join(''):'';display.hidden=!equipped.length;}
  }
  function renderCommunityMissions(){const host=document.getElementById('community-xp-missions-list');if(!host)return;const username=data.profile.display;const automaticProviders=new Set(['twitch','youtube','kick']);const cards=communityMissionCatalog().filter(mission=>!automaticProviders.has(mission.id)).map(mission=>{const claim=[...(data.communityClaims||[])].reverse().find(item=>item.username.toLowerCase()===username.toLowerCase()&&item.missionId===mission.id),proof=String(data.profile[mission.proofKey]||'');const status=claim?.status||'',label=status==='approved'?'COMPLETED':status==='pending'?'IN REVIEW':status==='declined'?'TRY AGAIN':'CLAIM XP';const rawLink=mission.href||proof;let link='';try{const parsed=new URL(rawLink);if(parsed.protocol==='https:')link=parsed.href;}catch{}return `<article class="community-xp-mission"><div class="mission-topline"><span class="eyebrow">${esc(mission.platform)} · COMMUNITY XP</span><b>+${mission.xp} XP</b></div><h3>${esc(mission.name)}</h3><form data-community-claim="${esc(mission.id)}"><label>Your ${esc(mission.platform)} username or profile URL<input class="field-input" name="proof" maxlength="120" value="${esc(proof)}" placeholder="Add your profile or username" required ${status==='approved'||status==='pending'?'disabled':''}></label><button class="button ${status==='approved'||status==='pending'?'button-secondary':'button-primary'}" type="submit" ${status==='approved'||status==='pending'?'disabled':''}>${label}</button></form>${link?`<a class="mission-visit-link" href="${esc(link)}" target="_blank" rel="noreferrer">OPEN ${esc(mission.platform.toUpperCase())} ↗</a>`:''}${status==='pending'?'<small class="mission-state">A staff member will verify your join/follow.</small>':''}</article>`;}).join('');const approvedFactions=data.factionClaims.filter(claim=>claim.status==='approved');const pendingFactions=data.factionClaims.filter(claim=>claim.status==='pending');const factionText=approvedFactions.length?`Verified: ${approvedFactions.map(claim=>esc(claim.factionName)).join(', ')}`:pendingFactions.length?'Your faction claim is waiting for in-game verification.':'Apply to a faction and receive +250 XP after an admin confirms your membership.';host.innerHTML=`<article class="community-xp-mission faction-xp-mission"><div class="mission-topline"><span class="eyebrow">GUILDS &amp; FACTIONS · COMMUNITY XP</span><b>+250 XP</b></div><h3>Join a faction</h3><p>${factionText}</p><button class="button button-secondary" data-go="profile">VIEW FACTION CLAIMS ↗</button></article><article class="community-xp-mission auto-social-xp-mission"><div class="mission-topline"><span class="eyebrow">AUTO VERIFIED · COMMUNITY XP</span><b>+100 XP</b></div><h3>Twitch, YouTube &amp; Kick</h3><p>Connect your account and follow VolksArcade. Verified follows award XP and a permanent supporter badge automatically.</p><button class="button button-secondary" data-go="profile">CONNECT ON MY PROFILE ↗</button></article>${cards}`;}
  function renderFactionRosters(){
    document.querySelectorAll('[data-faction-roster]').forEach(host=>{
      const id=host.dataset.factionRoster,faction=factionCatalog().find(item=>item.id===id);
      const members=liveMemberDirectory.filter(member=>(member.factionMemberships||[]).some(entry=>entry.factionId===id));
      const leader=members.find(member=>(member.factionMemberships||[]).some(entry=>entry.factionId===id&&entry.isLeader));
      const configuredLeader=leader?.name||(id==='house-volkah'?"Vol'Kah":id==='volkori-family'?data.profile.display:'EmperorVolkorian');
      const rows=members.map(member=>{
        const affiliation=member.factionMemberships.find(entry=>entry.factionId===id);
        const rank=affiliation?.rank||'Member';
        const rankLabel=affiliation?.isLeader&&!/leader|master/i.test(rank)?`LEADER · ${rank}`:rank;
        const orgLabel=[faction?.name,faction?.game].filter(Boolean).join(' · ');
        return `<button type="button" class="faction-player-row" data-view-profile="${esc(member.id)}">${member.avatar?`<img src="${esc(member.avatar)}" alt="" loading="lazy">`:`<span class="faction-player-initial">${esc(member.initial)}</span>`}<span><b>${esc(member.name)}</b><small>${esc(rankLabel)}</small><small class="faction-player-org">${esc(orgLabel)}</small></span><strong>LVL ${member.level}</strong></button>`;
      }).join('');
      host.innerHTML=`<div class="faction-roster-heading"><b>VERIFIED PLAYERS · ${members.length}</b><small>LEADER: ${esc(configuredLeader)}</small></div>${rows||'<small class="faction-roster-empty">No verified public members yet.</small>'}`;
    });
  }
  function renderGuildProgression(){
    const host=document.getElementById('guild-rank-affiliations');
    if(!host)return;
    if(!databaseMode||!data.currentUserId){host.innerHTML=`<div class="rank-faction"><span class="faction-crest">V</span><span><small>YOUR ORGS &amp; RANKS</small><b>Sign in to see your affiliations</b></span></div>`;return;}
    if(liveMemberDirectoryState==='loading'){host.innerHTML=`<div class="rank-faction"><span class="faction-crest">V</span><span><small>YOUR ORGS &amp; RANKS</small><b>Loading your guilds and ranks…</b></span></div>`;return;}
    if(liveMemberDirectoryState==='error'){host.innerHTML=`<div class="rank-faction-empty">Your org memberships could not load right now.</div>`;return;}
    const player=liveMemberDirectory.find(member=>String(member.id)===String(data.currentUserId));
    const affiliations=player?.factionMemberships||[];
    if(!affiliations.length){host.innerHTML=`<div class="rank-faction-empty">No guilds or orgs yet. Join one below and your rank will appear here.</div>`;return;}
    host.innerHTML=affiliations.map(affiliation=>{
      const rank=affiliation.rank||'Member';
      const rankLabel=affiliation.isLeader&&!/leader|master/i.test(rank)?`LEADER · ${rank}`:rank;
      const crest=(affiliation.faction||'V').slice(0,2).toUpperCase()||'V';
      return `<div class="rank-faction"><span class="faction-crest">${esc(crest)}</span><span><small>${esc(affiliation.faction)} · ${esc(affiliation.game||'MULTI-GAME')}</small><b>${esc(rankLabel)}</b></span></div>`;
    }).join('');
  }

  function renderFactionApplyNotices(){document.querySelectorAll('[data-apply-faction]').forEach(button=>{const factionId=button.dataset.applyFaction,claim=[...(data.factionClaims||[])].reverse().find(item=>item.factionId===factionId&&String(item.username||'').toLowerCase()===String(data.profile.display).toLowerCase());const box=button.closest('.faction-join-callout');if(!box)return;box.hidden=claim?.status==='approved';if(claim?.status==='pending'){button.disabled=true;button.textContent='APPLICATION PENDING';}else{button.disabled=false;button.textContent='APPLY & SELECT RANK ↗';}});}
  function updateProfilePage() {
    const pub = data.profile.public && data.settings.profilePublic;
    document.querySelector('.public-badge').textContent = pub ? 'PUBLIC PROFILE' : 'PRIVATE PROFILE';
    document.querySelector('.public-badge').style.color = pub ? '#8bd9ae' : '#e6c473';
    document.querySelector('.public-badge').style.borderColor = pub ? '#3b5b4c' : '#5b4d2f';
    renderBadges();
  }
  function renderSocialFollowPanel(){
    const panel=document.getElementById('social-connect-profile');if(!panel)return;
    panel.hidden=!hasAccount();
    const names={twitch:'Twitch Supporter',youtube:'YouTube Supporter',kick:'Kick Supporter'};
    const status=document.getElementById('social-connect-status');
    for(const provider of ['twitch','youtube','kick']){const button=panel.querySelector(`[data-social-connect="${provider}"]`);if(!button)continue;const connected=liveSocialBadges.some(row=>row.provider===provider);button.disabled=connected;button.textContent=connected?`${provider.toUpperCase()} SUPPORTER · BADGE EARNED`:`CONNECT ${provider.toUpperCase()} · +100 XP`;}
    if(status)status.textContent=liveSocialBadges.length?`Verified: ${liveSocialBadges.map(row=>names[row.provider]).filter(Boolean).join(' · ')}. Each platform rewards XP once.`:'Connect while signed in. A verified follow earns 100 XP and a permanent badge once per platform.';
  }
  async function resumeSocialFollowConnection(backend){
    const provider=sessionStorage.getItem('va-social-follow-pending');if(!['twitch','youtube'].includes(provider))return;
    sessionStorage.removeItem('va-social-follow-pending');
    try{
      const sessionData=await backend.session(),accessToken=sessionData?.session?.provider_token;
      if(!accessToken){showToast('The platform connection returned without an access token. Please connect again and approve access.');return;}
      const result=await backend.verifySocialFollow(provider,accessToken);
      if(!result?.verified){showToast(result?.message||'Follow not verified. Follow VolksArcade, then connect again.');return;}
      const auth=await backend.currentUser();if(auth.user)await hydrateBackendUser(backend,auth.user);
      showToast(result.awarded?`Verified follow · +${result.xp||100} XP and ${provider==='twitch'?'Twitch':'YouTube'} Supporter badge earned.`:`${provider==='twitch'?'Twitch':'YouTube'} Supporter badge is already earned.`);
    }catch(error){showToast(error.message||'Social follow could not be verified. Please reconnect and try again.');}
  }
  function renderBadges() {
    const visual = ['✦','♜','◈','⚑','⌁','★','◉','✧','⬡','✚'];
    const colors = ['gold','blue','','purple','gold','','blue','purple'];
    const staffBadge = staffRecord(data.profile.display) ? staffBadgeName(staffRecord(data.profile.display).role) : '', currentPremium=premiumApplicationFor(data.profile.display), supporterBadge=currentPremium?.status==='approved'?currentPremium.type:'', platformBadges=moderatorBadgesFor(data.profile.display);
    const badges = profileBadgeList();
    renderSocialFollowPanel();
    document.getElementById('badge-grid').innerHTML = badges.map((badge, i) => {const isDonator=badge==='Donator',isVaPlus=badge==='VA Plus',official=isDonator||isVaPlus||badge===staffBadge||badge===supporterBadge||platformBadges.includes(badge),label=isDonator?'VERIFIED DONATION':isVaPlus?'PREMIUM SUPPORTER':badge===supporterBadge?'SUPPORTER BADGE':platformBadges.includes(badge)?'PLATFORM MODERATOR':badge===staffBadge?'STAFF BADGE':'UNLOCKED',classes=['badge-item',official?'staff-badge-item':'',isDonator?'donator-badge-item':'',isVaPlus?'va-plus-badge-item':''].filter(Boolean).join(' '),artClasses=['badge-art',colors[i % colors.length],isDonator?'donator-badge-art':'',isVaPlus?'va-plus-badge-art':''].filter(Boolean).join(' '),icon=isDonator||isVaPlus?'✦':official?'⬟':visual[i % visual.length];return `<div class="${classes}"><span class="${artClasses}">${icon}</span><b>${esc(badge)}</b><small>${label}</small></div>`;}).join('');
  }
  function renderFaves() {
    const faves = (data.profile.favoriteGames || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 5);
    document.getElementById('favorite-games').innerHTML = (faves.length ? faves : ['Add favourite games']).map(g => `<span>${esc(g)}</span>`).join('');
  }
  const arcadeProgressionGames=['tetris','space-invaders','dino'];
  const arcadeWinningGames=['ladders','checkers','connect-four','chess','pacman','pong','breakout'];
  function arcadeRewardPreview(base,game,progression=1,won=false){
    const count=Math.max(1,Math.min(50,Math.floor(Number(progression)||1)));
    if(arcadeProgressionGames.includes(game))return Array.from({length:count},(_,index)=>Math.round((Number(base)||15)*Math.pow(1.05,index))).reduce((sum,value)=>sum+value,0);
    if(won&&arcadeWinningGames.includes(game))return 100;
    return Number(base)||15;
  }
  function arcadeRunId(){return window.crypto?.randomUUID?.()||'run-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
  function award(amount, source, resultOptions={}) {
    const game=source==='noughts-draw'?'noughts':source,progression=Math.max(1,Math.min(50,Math.floor(Number(resultOptions.progression)||1))),won=Boolean(resultOptions.won);
    if (databaseMode) {
      if(!data.currentUserId)return false;
      const gameNames={snake:'Snake',ladders:'Snakes & Ladders',reaction:'Reaction Test',tetris:'Tetris',checkers:'Checkers','connect-four':'Connect 4',noughts:'Noughts & Crosses',chess:'Chess',pacman:'Pac-Man','space-invaders':'Space Invaders',dino:'Dino Run',pong:'Pong','flappy-bird':'Flappy Bird',breakout:'Breakout'};
      const verifiedGames=['snake','ladders','noughts','tetris','checkers','connect-four','chess','dino','flappy-bird','pong','breakout'];
      const gameName=gameNames[game]||'This game';
      showToast(verifiedGames.includes(game)?`${gameName} did not award XP because this run was not verified.`:`${gameName} XP rewards are coming soon. This run did not award XP.`);
      return false;
    }
    const key = `${dayKey}:${source}`;
    if (data.daily[key]) { showToast('Today’s XP for this activity is already claimed.'); return false; }
    const localReward=arcadeRewardPreview(amount,game,progression,won);
    data.daily[key] = true; data.xp += localReward; data.spendableXp += localReward;
    persist(); update(); showToast(`+${localReward} XP · ${source}`); return true;
  }
  const challengeGameNames={snake:'Snake',ladders:'Snakes & Ladders',reaction:'Reaction test',tetris:'Tetris',checkers:'Checkers','connect-four':'Connect 4',noughts:'Noughts & Crosses',chess:'Chess',pacman:'Pac-Man','space-invaders':'Space Invaders',dino:'Dino Run',pong:'Pong','flappy-bird':'Flappy Bird',breakout:'Breakout'};
  function challengeWeekKey(){const d=new Date(),monday=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()));monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));return monday.toISOString().slice(0,10);}
  function challengeConfig(){const games=Object.keys(challengeGameNames),dailyIndex=Math.floor(Date.now()/86400000)%games.length;return {dailyGame:games[dailyIndex],week:challengeWeekKey()};}
  function ensureChallengeState(){const cfg=challengeConfig();data.challengeState=data.challengeState||{};if(data.challengeState.day!==dayKey)data.challengeState={...data.challengeState,day:dayKey,dailyPlays:0,dailyClaimed:false,dailyRewarded:false};if(data.challengeState.week!==cfg.week)data.challengeState={...data.challengeState,week:cfg.week,weeklyWins:0,weeklyClaimed:false};return cfg;}
  let liveChallengeCycles=[],liveChallengeProgress=[];
  async function refreshLiveChallenges(){liveChallengeCycles=[];liveChallengeProgress=[];renderChallenges();}
  function renderChallenges(){
    const host=document.getElementById('community-challenges');if(!host)return;
    if(databaseMode){host.innerHTML='<div class="empty-state">Verified arcade XP, daily and weekly rewards, streak bonuses and scoreboards are coming soon while secure game-result checks are built. Games remain playable, and existing XP and VA Coins stay in your account.</div>';return;}
    const progressByCycle=new Map(liveChallengeProgress.map(row=>[row.cycle_key,row]));
    if(databaseMode&&liveChallengeCycles.length){
      const daily=liveChallengeCycles.find(cycle=>cycle.cadence==='daily'),weekly=liveChallengeCycles.find(cycle=>cycle.cadence==='weekly');
      const streak=data.playerStreak||{},current=Math.max(0,Number(streak.current_streak)||0),best=Math.max(current,Number(streak.best_streak)||0),activeToday=streak.last_active_day===dayKey;
      const yday=new Date(Date.now()-86400000).toISOString().slice(0,10),nextStreak=activeToday?current:(streak.last_active_day===yday?current+1:1),streakBonus=activeToday?Math.min(current*5,50):Math.min(nextStreak*5,50);
      const dailyProgress=daily?progressByCycle.get(daily.cycle_key):null,dailyDone=Boolean(dailyProgress?.reward_issued_at);
      const atRisk=Boolean(streak.at_risk)&&!activeToday&&new Date().getUTCHours()>=21;
      const streakCard=`<article class="streak-card"><span class="event-date">DAILY STREAK · UTC RESET</span><span class="eyebrow">${current} DAY${current===1?'':'S'} · BEST ${best}</span><h3>${atRisk?'Your streak is at risk':'Keep your streak alive'}</h3><p>${atRisk?'Play today’s featured game before midnight UTC or your streak resets.':`Earn +5 XP more each day, up to +50 streak XP. ${activeToday?'Today’s streak is secured.':'Complete the daily game before midnight UTC.'}`}</p></article>`;
      const dailyCard=daily?`<article><span class="event-date">DAILY · ENDS ${new Date(daily.ends_at).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'})} UTC</span><span class="eyebrow">+${Number(daily.xp_reward)+streakBonus} XP ${dailyDone?'EARNED':'POSSIBLE'}</span><h3>Play ${esc(challengeGameNames[daily.game_key]||daily.game_key)}</h3><p>Start today’s featured run to earn the daily reward and your streak bonus.</p><div class="challenge-progress"><span>${dailyDone?'COMPLETE':'0 / 1 COMPLETE'}</span><button class="button button-primary" data-game="${esc(daily.game_key)}" ${dailyDone?'disabled':''}>${dailyDone?'XP EARNED':'PLAY GAME ↗'}</button></div></article>`:'';
      const weeklyProgress=weekly?progressByCycle.get(weekly.cycle_key):null,weeklyCard=weekly?`<article><span class="event-date">WEEKLY ROTATION · ENDS ${new Date(weekly.ends_at).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'})} UTC</span><span class="eyebrow">+${Number(weekly.xp_reward)} XP</span><h3>${esc(weekly.title)}</h3><p>Play ${esc(challengeGameNames[weekly.game_key]||weekly.game_key)} once on five different UTC days this week. One start per day counts.</p><div class="challenge-progress"><span>${Math.min(Number(weeklyProgress?.progress)||0,Number(weekly.target))} / ${Number(weekly.target)} DAYS</span><button class="button button-secondary" data-game="${esc(weekly.game_key)}">PLAY ${esc((challengeGameNames[weekly.game_key]||weekly.game_key).toUpperCase())} ↗</button></div></article>`:'';
      host.innerHTML=streakCard+dailyCard+weeklyCard;
      const quest=document.getElementById('arcade-weekly-quest');
      if(quest&&weekly){document.getElementById('arcade-weekly-title').textContent=weekly.title;document.getElementById('arcade-weekly-progress').textContent=`${Math.min(Number(weeklyProgress?.progress)||0,Number(weekly.target))} / ${weekly.target} DAYS`;document.getElementById('arcade-weekly-reward').textContent=`+${num(weekly.xp_reward)} XP`;}
      return;
    }
    const cfg=ensureChallengeState(),daily=challengeGameNames[cfg.dailyGame],streak=data.playerStreak||{};
    host.innerHTML=`<article><span class="event-date">DAILY · ${esc(dayKey)}</span><span class="eyebrow">+40 XP</span><h3>Play ${esc(daily)}</h3><p>Start today’s featured game for account XP and a growing daily streak.</p><div class="challenge-progress"><span>0 / 1 COMPLETE</span><button class="button button-primary" data-game="${cfg.dailyGame}">PLAY GAME ↗</button></div></article><article class="streak-card"><span class="event-date">DAILY STREAK</span><h3>${Number(streak.current_streak)||0} day streak</h3><p>Daily streak rewards are available after account sign-in.</p></article><article><span class="event-date">WEEKLY ROTATION</span><h3>Play a rotating featured game</h3><p>Weekly game and progress load from your signed-in account.</p></article>`;
  }
  async function refreshStreakAndNotifications(){
    if(!databaseMode||!data.currentUserId)return;
    try{const backend=await window.VABackendReady;data.databaseNotifications=await backend.notifications(data.currentUserId);data.playerStreak={current_streak:0,best_streak:0,last_active_day:null,at_risk:false};updateNotificationBadge();renderChallenges();}
    catch(error){console.warn('Notifications could not load:',error.message);}
  }
  function scheduleStreakReminder(){if(streakReminderTimer){clearTimeout(streakReminderTimer);streakReminderTimer=null;}}
  async function trackArcadePlay(game){
    if(!databaseMode){const cfg=ensureChallengeState();if(game===cfg.dailyGame&&!data.challengeState.dailyClaimed){data.challengeState.dailyPlays=1;data.challengeState.dailyClaimed=true;data.xp+=40;data.spendableXp+=40;persist();update();showToast('+40 XP · Daily arcade event complete');renderChallenges();}return;}
    if(data.currentUserId)showToast('Verified daily and weekly arcade rewards are coming soon. Games remain playable.');
  }

  let backendWalletRefreshPromise=null;
  async function refreshBackendWallet(backend,refreshOwned=true,force=false){
    if(!databaseMode||!data.currentUserId)return;
    if(backendWalletRefreshPromise){if(!force)return backendWalletRefreshPromise;await backendWalletRefreshPromise.catch(()=>{});}
    const userId=data.currentUserId;
    backendWalletRefreshPromise=(async()=>{
      const wallet=await backend.wallet(userId);
      const owned=refreshOwned?await backend.ownedStoreItems(userId):null;
      if(data.currentUserId!==userId)return;
      const nextXp=Number(wallet?.lifetime_xp||0),nextSpendable=Number(wallet?.spendable_xp||0),nextCoins=Number(wallet?.va_coins||0);
      let changed=nextXp!==data.xp||nextSpendable!==data.spendableXp||nextCoins!==data.wallet;
      data.xp=nextXp;data.spendableXp=nextSpendable;data.wallet=nextCoins;data.level=levelFor(data.xp).level;
      if(owned){const nextOwned=owned.map(row=>row.item_id);changed=changed||JSON.stringify(nextOwned)!==JSON.stringify(data.owned);data.owned=nextOwned;}
      if(changed)update();
    })();
    try{await backendWalletRefreshPromise;}finally{backendWalletRefreshPromise=null;}
  }
  function refreshVisibleAccountWallet(){
    if(!databaseMode||!data.currentUserId||document.hidden)return;
    void window.VABackendReady.then(backend=>refreshBackendWallet(backend,false)).catch(error=>console.warn('Account progress refresh failed:',error.message));
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshVisibleAccountWallet();});
  window.addEventListener('focus',refreshVisibleAccountWallet);
  setInterval(refreshVisibleAccountWallet,30_000);
  function updateGameBestLabels() {
    document.getElementById('snake-best-label').textContent = num(data.snakeBest);
    const tetrisLabel = document.getElementById('tetris-best-label'); if (tetrisLabel) tetrisLabel.textContent = num(data.tetrisBest);
    document.getElementById('reaction-best-label').textContent = data.reactionBest ? `${data.reactionBest} ms` : '—';
  }

  function applyArcadeFilters(){
    const page=document.getElementById('page-arcade');if(!page)return;
    const filter=page.querySelector('[data-arcade-filter].selected')?.dataset.arcadeFilter||'all';
    const query=String(page.querySelector('#arcade-game-search')?.value||'').trim().toLowerCase();
    const quick=new Set(['game-snake','game-reaction','game-tetris','game-noughts','game-pacman','game-invaders','game-dino','game-pong','game-flappy','game-breakout']);
    const strategy=new Set(['game-checkers','game-connect-four','game-chess']);
    const multiplayer=new Set(['game-ladders','game-chess']);
    const cards=[...page.querySelectorAll('.games-grid .game-card')];
    let shown=0;
    cards.forEach(card=>{const text=(card.innerText||'').toLowerCase();const category=filter==='all'||(filter==='quick'&&[...quick].some(name=>card.classList.contains(name)))||(filter==='strategy'&&[...strategy].some(name=>card.classList.contains(name)))||(filter==='multiplayer'&&[...multiplayer].some(name=>card.classList.contains(name)));const matches=category&&(!query||text.includes(query));card.hidden=!matches;if(matches)shown++;});
    const count=page.querySelector('#arcade-result-count');if(count)count.textContent=`${shown} ${shown===1?'GAME':'GAMES'}`;
    const empty=page.querySelector('#arcade-empty-results');if(empty)empty.hidden=shown>0;
  }
  document.addEventListener('input',event=>{if(event.target?.id==='arcade-game-search')applyArcadeFilters();});
  document.addEventListener('change',event=>{if(event.target?.id==='arcade-weekly-game-select')renderWeeklyArcadeGameLeaderboard();});
  document.addEventListener('click', async e => {
    const socialConnect=e.target.closest('[data-social-connect]');
    if(socialConnect){if(!databaseMode||!data.currentUserId){showToast('Sign in to connect a social account and earn XP.');return;}const provider=socialConnect.dataset.socialConnect;try{const backend=await window.VABackendReady;if(provider==='kick'){await backend.connectKickAccount();return;}sessionStorage.setItem('va-social-follow-pending',provider);await backend.connectSocialAccount(provider);}catch(error){sessionStorage.removeItem('va-social-follow-pending');showToast(/manual.*link|link.*identity/i.test(error.message||'')?'Enable manual identity linking in Supabase Authentication settings, then try again.':error.message||'Could not connect that account.');}return;}
    const arcadeFilter=e.target.closest('[data-arcade-filter]');
    if(arcadeFilter){const page=document.getElementById('page-arcade');page?.querySelectorAll('[data-arcade-filter]').forEach(button=>{const active=button===arcadeFilter;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));});applyArcadeFilters();return;}
    if (!hasAccount() && e.target.closest('#page-store button, #page-store input, #page-store select, #page-store a, #page-store [role="button"]') && !e.target.closest('#page-store a[data-public-merch-link], #page-store [data-store-jump="store-merch"], #store-account-gate')) {
      e.preventDefault(); openModal('auth','signup'); showToast('Sign up or sign in to use VA Store features.'); return;
    }
    const communityTab=e.target.closest('[data-community-tab]');if(communityTab){document.querySelectorAll('[data-community-tab]').forEach(tab=>tab.classList.toggle('active',tab===communityTab));document.querySelectorAll('[data-community-panel]').forEach(panel=>panel.hidden=panel.dataset.communityPanel!==communityTab.dataset.communityTab);if(communityTab.dataset.communityTab==='events')renderChallenges();return;}
    const factionApply=e.target.closest('[data-apply-faction]');if(factionApply){openModal('faction-apply',factionApply.dataset.applyFaction);return;}
    const messageDelete=e.target.closest('[data-delete-chat]');if(messageDelete){const room=data.activeChatRoom,list=data.platformChats[room]||[],message=list.find(item=>String(item.id)===messageDelete.dataset.deleteChat);if(!message)return;const own=String(message.author).toLowerCase()===String(data.profile.display).toLowerCase();if(!own&&!canModerateRoom(room)){showToast('You can only remove your own messages.');return;}if(databaseMode){try{const backend=await window.VABackendReady;await backend.deleteMessage(message.id);await refreshLiveChat(room);renderAdminChatReview();return;}catch(error){showToast(error.message||'Message could not be deleted.');return;}}data.platformChats[room]=list.filter(item=>item!==message);persist();renderPlatformChat();renderAdminChatReview();return;}
    const messageEdit=e.target.closest('[data-edit-chat]');if(messageEdit){const list=data.platformChats[data.activeChatRoom]||[],message=list.find(item=>String(item.id)===messageEdit.dataset.editChat);if(!message||String(message.author).toLowerCase()!==String(data.profile.display).toLowerCase())return;const revised=window.prompt('Edit your message',message.text);if(revised===null)return;if(!revised.trim()){showToast('A message cannot be blank. Use delete instead.');return;}if(databaseMode){try{const backend=await window.VABackendReady;await backend.editMessage(message.id,revised.trim());await refreshLiveChat(data.activeChatRoom);return;}catch(error){showToast(error.message||'Message could not be edited.');return;}}message.text=revised.trim();message.editedAt=new Date().toISOString();persist();renderPlatformChat();return;}
    const messagePin=e.target.closest('[data-pin-chat]');if(messagePin){const room=data.activeChatRoom;if(!canModerateRoom(room)){showToast('Only assigned staff can pin chat messages.');return;}const message=(data.platformChats[room]||[]).find(item=>String(item.id)===messagePin.dataset.pinChat);if(!message)return;if(databaseMode){try{const backend=await window.VABackendReady;await backend.pinMessage(message.id);await refreshLiveChat(room);return;}catch(error){showToast(error.message||'Message could not be pinned.');return;}}message.pinned=!message.pinned;message.pinnedBy=data.profile.display;if(message.pinned&&String(message.author).toLowerCase()!==String(data.profile.display).toLowerCase()){data.notifications=data.notifications||[];data.notifications.unshift({id:`pin-${Date.now()}`,type:'pin',username:message.author,room:chatRooms().find(item=>item.id===room)?.name||room,by:data.profile.display,at:new Date().toISOString(),read:false});updateNotificationBadge();}persist();renderPlatformChat();return;}
    const adminJump=e.target.closest('[data-admin-jump]');if(adminJump){const destination=document.getElementById(adminJump.dataset.adminJump);if(adminJump.dataset.adminTab==='directory'||adminJump.dataset.adminTab==='sanctions'){document.querySelector('[data-sanction-tab="'+adminJump.dataset.adminTab+'"]')?.click();}else if(adminJump.dataset.adminTab){document.querySelector('[data-admin-staff-tab="'+adminJump.dataset.adminTab+'"]')?.click();}destination?.scrollIntoView({behavior:'smooth',block:'start'});destination?.classList.add('admin-jump-highlight');setTimeout(()=>destination?.classList.remove('admin-jump-highlight'),1300);return;}
    const staffTab=e.target.closest('[data-admin-staff-tab]');if(staffTab){if(staffTab.dataset.adminStaffTab==='owner'&&currentStaffRole()!=='Owner'){showToast('Only the site owner can open live site controls.');return;}document.querySelectorAll('[data-admin-staff-tab]').forEach(tab=>tab.classList.toggle('active',tab===staffTab));document.querySelectorAll('[data-admin-staff-panel]').forEach(panel=>panel.hidden=panel.dataset.adminStaffPanel!==staffTab.dataset.adminStaffTab);if(staffTab.dataset.adminStaffTab==='owner')renderOwnerControls();return;}
    const sanctionTab=e.target.closest('[data-sanction-tab]');if(sanctionTab){document.querySelectorAll('[data-sanction-tab]').forEach(tab=>tab.classList.toggle('active',tab===sanctionTab));document.querySelectorAll('[data-sanction-panel]').forEach(panel=>panel.hidden=panel.dataset.sanctionPanel!==sanctionTab.dataset.sanctionTab);if(sanctionTab.dataset.sanctionTab==='sanctions')renderSanctions();return;}
    const noteDelete=e.target.closest('[data-note-delete]');if(noteDelete){if(!can(staffRecord(data.profile.display)?.role|| (moderatorAssignmentsFor(data.profile.display).length?'Moderator':''),'staffNotes'))return;if(databaseMode){try{const backend=await window.VABackendReady;await backend.deleteStaffNote(noteDelete.dataset.noteDelete);data.staffNotes=data.staffNotes.filter(note=>note.id!==noteDelete.dataset.noteDelete);renderAdminNotes();}catch(error){showToast(error.message||'Note could not be deleted.');}return;}data.staffNotes=data.staffNotes.filter(note=>note.id!==noteDelete.dataset.noteDelete);persist();renderAdminNotes();return;}
    const reviewNotice=e.target.closest('[data-admin-review-target]');if(reviewNotice){closeDrawer();route('admin');if(reviewNotice.dataset.adminReviewTab)document.querySelector(`[data-admin-staff-tab="${CSS.escape(reviewNotice.dataset.adminReviewTab)}"]`)?.click();const target=document.querySelector(reviewNotice.dataset.adminReviewTarget);target?.scrollIntoView({behavior:'smooth',block:'center'});return;}
    const routeButton = e.target.closest('[data-route]'); if (routeButton) { route(routeButton.dataset.route); return; }
    const goButton = e.target.closest('[data-go]'); if (goButton) { route(goButton.dataset.go); return; }
    const gameButton = e.target.closest('[data-game]'); if (gameButton) { openGame(gameButton.dataset.game); return; }
    const toastButton = e.target.closest('[data-toast]'); if (toastButton) { showToast(toastButton.dataset.toast); return; }
    if (e.target.closest('[data-open-house]')) { openModal('house'); return; }
    if (e.target.closest('[data-open-ueeif]')) { openModal('ueeif'); return; }
    if (e.target.closest('[data-open-vampiric]')) { openModal('vampiric'); return; }
    const orgTab = e.target.closest('[data-ueeif-tab]');
    if (orgTab) {
      const modalBody = document.getElementById('modal-body');
      modalBody.querySelectorAll('[data-ueeif-tab]').forEach(tab => { const active = tab === orgTab; tab.classList.toggle('active', active); tab.setAttribute('aria-selected', String(active)); });
      modalBody.querySelectorAll('[data-ueeif-panel]').forEach(panel => { panel.hidden = panel.dataset.ueeifPanel !== orgTab.dataset.ueeifTab; });
      return;
    }
    const adminProfile=e.target.closest('[data-admin-open-profile]');if(adminProfile){if(!can(currentStaffRole(),'manageMembers')){showToast('Your staff role cannot view member tools.');return;}openPublicMemberProfile(adminProfile.dataset.adminOpenProfile);return;}
    const adminAction = e.target.closest('[data-admin-member-action]');
    if (adminAction) {
      if (!can(currentStaffRole(), 'manageMembers')) { showToast('Your staff role cannot manage members.'); return; }
      const id = adminAction.dataset.memberId, current = data.memberOverrides[id] || {};
      if(databaseMode){
        const action=adminAction.dataset.adminMemberAction, member=liveMemberDirectory.find(item=>item.name===id);
        if(['edit','remove'].includes(action)){showToast('Profile editing and account removal are not available in this live staff panel.');return;}
        if(member&&['warn','suspend','ban','restore'].includes(action)){
          const card=adminAction.closest('.admin-member-card'), reason=card.querySelector(action==='ban'?'[data-ban-reason]':'[data-sanction-reason]')?.value||'Staff action';
          const categories=action==='suspend'?[...card.querySelectorAll('[data-sanction-category]:checked')].map(input=>input.value):[];
          const duration=action==='suspend'?Number(card.querySelector('[data-sanction-duration]')?.value||1):null;
          try{const backend=await window.VABackendReady;await backend.moderateMember(member.id,action,reason,categories,duration);await refreshBackendAdminData();renderAdminMembers(document.getElementById('admin-member-search')?.value||'');renderSanctions();showToast('Staff action saved for '+member.name+'.');}
          catch(error){showToast(error.message||'Staff action could not be saved.');}return;
        }
      }

      if (adminAction.dataset.adminMemberAction === 'edit') { openModal('member', id); return; }
      if (adminAction.dataset.adminMemberAction === 'warn') { current.warnings = (current.warnings || 0) + 1; data.memberOverrides[id] = current; persist(); renderAdminMembers(); showToast(`Warning recorded for ${id}.`); return; }
      if (adminAction.dataset.adminMemberAction === 'suspend' || adminAction.dataset.adminMemberAction === 'ban') { const card=adminAction.closest('.admin-member-card'),action=adminAction.dataset.adminMemberAction,reason=card.querySelector(action==='ban'?'[data-ban-reason]':'[data-sanction-reason]')?.value||'Other';current.status=action==='ban'?'banned':'suspended';current.reason=reason;current.issuedBy=data.profile.display;current.startedAt=new Date().toISOString();if(action==='suspend'){const hours=Number(card.querySelector('[data-sanction-duration]')?.value||1);current.endsAt=new Date(Date.now()+hours*3600000).toISOString();current.durationHours=hours;current.categories=[...card.querySelectorAll('[data-sanction-category]:checked')].map(input=>input.value);if(!current.categories.length)current.categories=['chat'];}else{current.endsAt='';current.categories=[];}data.memberOverrides[id]=current;data.moderationHistory.push({id:`mod-${Date.now()}`,username:id,action:current.status,reason,currentEnd:current.endsAt,categories:current.categories,by:data.profile.display,at:current.startedAt});persist();renderAdminMembers();renderMembers();renderAdminChatReview();showToast(`${id} ${current.status} in this preview.`);return; }
      if (adminAction.dataset.adminMemberAction === 'restore') { const prior=current.status;data.moderationHistory.push({id:`mod-${Date.now()}`,username:id,action:'restored',reason:current.reason||'Staff restored access',currentEnd:current.endsAt,categories:current.categories,by:data.profile.display,at:new Date().toISOString()});delete current.status;delete current.endsAt;delete current.categories;delete current.reason;delete current.startedAt;data.memberOverrides[id]=current;persist();renderAdminMembers();renderMembers();renderSanctions();showToast(`${id}'s access restored${prior?` from ${prior}`:''}.`);return; }
      if (adminAction.dataset.adminMemberAction === 'remove') { data.removedMembers = data.removedMembers.includes(id) ? data.removedMembers.filter(name => name !== id) : [...data.removedMembers, id]; persist(); renderAdminMembers(); renderMembers(); showToast(data.removedMembers.includes(id) ? `${id} removed from the preview directory.` : `${id} reinstated in the preview directory.`); return; }
    }
    const premiumDecision = e.target.closest('[data-premium-decision]');
    if (premiumDecision) {
      if (!can(staffRecord(data.profile.display)?.role, 'reviewPremium')) { showToast('Your staff role cannot review Premium access.'); return; }
      if(databaseMode){const application=(data.premiumReviewQueue||[]).find(item=>item.id===premiumDecision.dataset.premiumDecision);if(!application||application.status!=='pending')return;const decision=premiumDecision.dataset.decision,amountField=premiumDecision.closest('.claim-review-card')?.querySelector('[data-premium-amount]'),verifiedAmount=amountField?Number(amountField.value):0;if(decision==='approved'&&isDonationApplication(application)&&(!Number.isFinite(verifiedAmount)||verifiedAmount<=0)){showToast('Enter the verified donation amount in GBP before approving.');return;}try{const backend=await window.VABackendReady;await backend.reviewSupportApplication(application.id,decision==='approved',Number(application.durationMonths)||1,isDonationApplication(application)?verifiedAmount:null);await refreshBackendAdminData();await refreshMemberDirectory();if(application.username.toLowerCase()===data.profile.display.toLowerCase()){const auth=await backend.currentUser();await hydrateBackendUser(backend,auth.user);}showToast(`Support request ${premiumDecision.dataset.decision==='approved'?'verified':'declined'}.`);}catch(error){showToast(error.message||'Support request could not be reviewed.');}return;}
      const application = data.premiumApplications.find(item => item.id === premiumDecision.dataset.premiumDecision);
      if (!application || application.status !== 'pending') return;
      application.status = premiumDecision.dataset.decision;const amountField=premiumDecision.closest('.claim-review-card')?.querySelector('[data-premium-amount]');if(isDonationApplication(application)&&application.status==='approved'){const verifiedAmount=Number(amountField?.value??application.amountGbp??application.amount);if(!Number.isFinite(verifiedAmount)||verifiedAmount<=0){showToast('Enter the verified donation amount in GBP before approving.');application.status='pending';return;}application.amountGbp=verifiedAmount;application.amount=String(verifiedAmount);} application.reviewedBy = data.profile.display; application.reviewedAt = new Date().toISOString();
      if(application.status==='approved'&&!isDonationApplication(application)){const months=Math.max(1,Math.min(12,Number(application.durationMonths)||1)),expires=new Date();expires.setMonth(expires.getMonth()+months);application.kind='subscription';application.expiresAt=expires.toISOString();}else if(isDonationApplication(application)){application.kind='donation';}
      persist(); renderPremiumClaims(); renderPremiumAccess(); update(); showToast(`Premium request ${application.status}.`); return;
    }
    const modDecision=e.target.closest('[data-moderator-scope-decision]');
    if(modDecision){if(!can(staffRecord(data.profile.display)?.role,'manageModerators')){showToast('Only the owner or an administrator can assign moderators.');return;}const application=data.moderatorApplications.find(item=>item.id===modDecision.dataset.moderatorScopeDecision),scope=modDecision.dataset.scope;if(!application||!['pending','partial'].includes(application.status)||!application.scopes.includes(scope))return;application.decisions=application.decisions||Object.fromEntries(application.scopes.map(value=>[value,'pending']));if(application.decisions[scope]!=='pending')return;application.decisions[scope]=modDecision.dataset.decision;if(databaseMode){if(Object.values(application.decisions).every(value=>value!=='pending')){try{const backend=await window.VABackendReady,decisions=Object.fromEntries(Object.entries(application.decisions).map(([key,value])=>[key,value==='declined'?'denied':value]));await backend.reviewModeratorApplication(application.id,decisions);await refreshBackendAdminData();showToast('Moderator application decisions saved.');}catch(error){application.decisions[scope]='pending';showToast(error.message||'Moderator application could not be reviewed.');}}else{persist();renderAdminModerators();showToast('Decision saved here. Finish the remaining requested areas to submit it.');}return;}if(modDecision.dataset.decision==='approved'&&!data.moderatorAssignments.some(item=>item.username.toLowerCase()===application.username.toLowerCase()&&item.scope===scope))data.moderatorAssignments.push({id:`mod-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,username:application.username,scope,assignedBy:data.profile.display,assignedAt:new Date().toISOString()});const decisions=Object.values(application.decisions);if(decisions.every(value=>value!=='pending')){application.status=decisions.includes('approved')?'approved':'declined';application.reviewedBy=data.profile.display;application.reviewedAt=new Date().toISOString();}persist();renderAdminModerators();renderMembers();update();showToast(`${moderatorScopeName(scope)} ${modDecision.dataset.decision==='approved'?'moderator approved':'request denied'}.`);return;}
    const removeMod=e.target.closest('[data-remove-mod-assignment]');if(removeMod){if(!can(staffRecord(data.profile.display)?.role,'manageModerators')){showToast('Only the owner or an administrator can remove moderators.');return;}const assignment=data.moderatorAssignments.find(item=>item.id===removeMod.dataset.removeModAssignment);if(!assignment)return;if(databaseMode){try{const backend=await window.VABackendReady,account=await backend.profileByUsername(assignment.username),scopes=data.moderatorAssignments.filter(item=>item.username.toLowerCase()===assignment.username.toLowerCase()&&item.id!==assignment.id).map(item=>item.scope);if(!account)throw new Error('Player account could not be found.');await backend.saveModeratorScopes(account.id,scopes,data.currentUserId);await refreshBackendAdminData();showToast(`${moderatorScopeName(assignment.scope)} access removed for ${assignment.username}.`);}catch(error){showToast(error.message||'Moderator access could not be removed.');}return;}data.moderatorAssignments=data.moderatorAssignments.filter(item=>item.id!==assignment.id);persist();renderAdminModerators();renderMembers();update();showToast('Moderator access removed.');return;}
    const roomButton=e.target.closest('[data-platform-room]');if(roomButton){const room=chatRooms().find(item=>item.id===roomButton.dataset.platformRoom);if(!room)return;if(room.leaderOnly&&!canUseLeaderRoom(room)){showToast('This private room is for verified faction leaders.');return;}data.activeChatRoom=room.id;persist();renderPlatformChat();if(databaseMode)refreshLiveChat(room.id);return;}
    const factionChat=e.target.closest('[data-chat-room]');if(factionChat){data.activeChatRoom=factionChat.dataset.chatRoom;route('platform');return;}
    const removeChat=e.target.closest('[data-remove-chat-message]');if(removeChat){if(!canModerateRoom(removeChat.dataset.removeChatMessage)){showToast('This room is outside your assigned moderation scope.');return;}if(databaseMode){try{const backend=await window.VABackendReady;await backend.deleteMessage(removeChat.dataset.messageId);await refreshAdminChatData();await refreshLiveChat(removeChat.dataset.removeChatMessage,false);return;}catch(error){showToast(error.message||'Message could not be removed.');return;}}const list=data.platformChats[removeChat.dataset.removeChatMessage]||[];data.platformChats[removeChat.dataset.removeChatMessage]=list.filter(item=>item.id!==removeChat.dataset.messageId);persist();renderAdminChatReview();renderPlatformChat();return;}
    const liftSanction=e.target.closest('[data-lift-sanction]');if(liftSanction){if(!can(currentStaffRole(),'manageMembers'))return;const person=liftSanction.dataset.liftSanction,record=data.memberOverrides[person]||{};data.moderationHistory.push({id:`mod-${Date.now()}`,username:person,action:'restored',reason:record.reason||'Staff restored access',currentEnd:record.endsAt,categories:record.categories,by:data.profile.display,at:new Date().toISOString()});delete record.status;delete record.endsAt;delete record.categories;delete record.reason;delete record.startedAt;data.memberOverrides[person]=record;persist();renderSanctions();renderAdminMembers();renderMembers();return;}
    const buyButton = e.target.closest('[data-buy-reward]'); if (buyButton) { buyReward(buyButton.dataset.buyReward); return; }
    const equipButton=e.target.closest('[data-equip-reward]');if(equipButton){equipReward(equipButton.dataset.equipReward);return;}
    const exchange=e.target.closest('[data-exchange-xp]');if(exchange){const xp=Number(exchange.dataset.exchangeXp),coins=Number(exchange.dataset.exchangeCoins);if(data.spendableXp<xp){showToast(`You need ${num(xp-data.spendableXp)} more spendable XP.`);return;}if(databaseMode){try{const backend=await window.VABackendReady;await backend.exchangeXp(xp,crypto.randomUUID());await refreshBackendWallet(backend);showToast(`${num(xp)} XP exchanged for ${num(coins)} VA Coins. Your level is unchanged.`);}catch(error){showToast(error.message||'XP could not be exchanged.');}return;}data.spendableXp-=xp;data.wallet+=coins;persist();update();showToast(`${num(xp)} XP exchanged for ${num(coins)} VA Coins. Your level is unchanged.`);return;}
    const coinPack=e.target.closest('[data-coin-pack]');if(coinPack){showToast('PayPal checkout is not ready yet. No payment was taken.');return;}
    const lockButton = e.target.closest('[data-level-lock]'); if (lockButton) { showToast(`Reach level ${lockButton.dataset.levelLock} to unlock this reward.`); return; }
    const previewButton=e.target.closest('#preview-player-button'); if(previewButton){setNewPlayerPreview(!isNewPlayerPreview());return;}
    const modalButton = e.target.closest('[data-modal]'); if (modalButton) { openModal(modalButton.dataset.modal,modalButton.dataset.authMode||''); }
    const claimDecision = e.target.closest('[data-claim-decision]');
    if (claimDecision) {
      if (!databaseMode&&!can(staffRecord(data.profile.display)?.role, 'reviewClaims')) { showToast('Your staff role cannot review faction claims.'); return; }
      if(databaseMode){try{const backend=await window.VABackendReady;await backend.reviewFactionApplication(claimDecision.dataset.claimDecision,claimDecision.dataset.decision==='approved');await refreshBackendAdminData();await hydrateBackendUser(backend,await backend.currentUser().then(result=>result.user));showToast(`Faction application ${claimDecision.dataset.decision}. +250 XP if approved.`);}catch(error){showToast(error.message||'Faction application could not be reviewed.');}return;}
      const claim = data.factionClaims.find(item => item.claimId === claimDecision.dataset.claimDecision);
      if (!claim || claim.status !== 'pending') return;
      claim.status = claimDecision.dataset.decision;
      claim.reviewedAt = new Date().toISOString();
      claim.reviewedBy = data.profile.display;
      let factionXp=0;if(claim.status==='approved'&&claim.submittedAt!=='Owner profile'&&!data.factionClaims.some(item=>item.factionId===claim.factionId&&item.xpAwarded)){factionXp=250;claim.xpAwarded=factionXp;data.xp+=factionXp;data.spendableXp+=factionXp;}
      persist(); update(); renderAdminClaims();
      showToast(`Faction claim ${claim.status}.${factionXp?` +${factionXp} XP awarded.`:''}`);
      return;
    }
    const communityDecision=e.target.closest('[data-community-xp-decision]');if(communityDecision){if(!can(currentStaffRole(),'reviewCommunity')){showToast('Only staff with community review access can decide these claims.');return;}const claim=(data.pendingCommunityXpClaims||[]).find(item=>item.id===communityDecision.dataset.communityXpDecision)||data.communityClaims.find(item=>item.id===communityDecision.dataset.communityXpDecision);if(!claim||claim.status!=='pending')return;const approve=communityDecision.dataset.decision==='approved';if(databaseMode){try{const backend=await window.VABackendReady;await backend.reviewCommunityXpClaim(claim.id,approve);await refreshBackendAdminData();const auth=await backend.currentUser();await hydrateBackendUser(backend,auth.user);showToast(approve?'Community mission verified and XP awarded.':'Community XP claim denied.');}catch(error){showToast(error.message||'Community XP decision could not be saved.');}return;}claim.status=approve?'approved':'declined';claim.reviewedBy=data.profile.display;claim.reviewedAt=new Date().toISOString();if(approve&&!claim.xpAwarded){claim.xpAwarded=Number(claim.xp)||0;data.xp+=claim.xpAwarded;data.spendableXp+=claim.xpAwarded;}persist();update();renderCommunityXpClaims();showToast(approve?`Community mission verified · +${claim.xpAwarded} XP.`:'Community XP claim denied.');return;}
  });
  const sidebar=document.getElementById('sidebar'),sidebarBackdrop=document.getElementById('sidebar-backdrop'),mobileMenu=document.getElementById('mobile-menu');
  function closeSidebar(){sidebar.classList.remove('mobile-open');sidebarBackdrop.classList.remove('open');mobileMenu.setAttribute('aria-expanded','false');sidebar.setAttribute('aria-hidden',String(matchMedia('(max-width: 620px)').matches));document.body.classList.remove('sidebar-open');}
  function openSidebar(){sidebar.classList.add('mobile-open');sidebarBackdrop.classList.add('open');mobileMenu.setAttribute('aria-expanded','true');sidebar.setAttribute('aria-hidden','false');document.body.classList.add('sidebar-open');}
  mobileMenu.addEventListener('click',()=>sidebar.classList.contains('mobile-open')?closeSidebar():openSidebar());
  document.getElementById('sidebar-close').addEventListener('click',closeSidebar);
  sidebarBackdrop.addEventListener('click',closeSidebar);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&sidebar.classList.contains('mobile-open')){closeSidebar();mobileMenu.focus();}});
  let swipeStart=null;
  document.addEventListener('pointerdown',event=>{if(!matchMedia('(max-width: 620px)').matches)return;swipeStart={x:event.clientX,y:event.clientY,open:sidebar.classList.contains('mobile-open')};},{passive:true});
  document.addEventListener('pointerup',event=>{if(!swipeStart)return;const dx=event.clientX-swipeStart.x,dy=event.clientY-swipeStart.y,wasOpen=swipeStart.open,startX=swipeStart.x;swipeStart=null;if(Math.abs(dx)<58||Math.abs(dx)<Math.abs(dy)*1.25)return;if(!wasOpen&&startX<26&&dx>0)openSidebar();else if(wasOpen&&dx<0&&startX<280)closeSidebar();},{passive:true});
  sidebar.setAttribute('aria-hidden',String(matchMedia('(max-width: 620px)').matches));
  window.addEventListener('resize',()=>{if(!matchMedia('(max-width: 620px)').matches){sidebar.classList.remove('mobile-open');sidebarBackdrop.classList.remove('open');document.body.classList.remove('sidebar-open');mobileMenu.setAttribute('aria-expanded','false');sidebar.setAttribute('aria-hidden','false');}else if(!sidebar.classList.contains('mobile-open'))sidebar.setAttribute('aria-hidden','true');});
  ['open-profile','top-profile','edit-profile-short','edit-profile','edit-profile-social','edit-faves'].forEach(id => document.getElementById(id).addEventListener('click', () => openModal('profile')));
  document.querySelector('.page-footer button').addEventListener('click', () => openModal('settings'));

  function factionCatalog() {
    return [
      { id:'house-volkah', name:"House Vol'Kah", game:'Star Trek Online', requirements:'KDF Alignment', ranks:['Bekk',"La' Commander",'Boq Colonel',"Sa' General","'Aj Admiral",'Vol’Kah Council Members','JoH — Leader of the House'], roles:[] },
      { id:'ueeif', name:'United Empire of Earth Imperial Fleet (UEEIF)', game:'Star Citizen', requirements:'None', ranks:['Colonel','Major','Warrant Officer','Sergeant','Private','Recruit'], roles:[{name:'Founder',rank:'General',permissions:'All Access'},{name:'Officer',rank:'Officer',permissions:'Manage Members, Ranks & Roles'},{name:'Recruitment',rank:'Recruiter',permissions:'Manage Applicants'},{name:'Marketing',rank:'Marketing',permissions:'Manage Branding'}] },
      ...data.factions.map(f => ({ id:f.id || `custom-${slug(f.name)}`, name:f.name, game:f.game, ranks:f.ranks || [], roles:[] })),
      { id:'vampiric-hierarchy', name:'Vampiric Hierarchy', game:'The Elder Scrolls Online', requirements:'EU server', ranks:['Vampire Overlord','Vampire Council','Royal Vampire','Vampire Lord','Vampire General','Vampire','PureBloods'], roles:[] },
      { id:'volkori-family', name:'The Volkori Family', game:'Grand Theft Auto VI Online', requirements:'Pre-launch recruitment · GTA VI Online pending', ranks:['Mob Boss','Underboss','Capo','Lieutenant','Soldier','Associate','Prospective Member'], roles:[] }
    ];
  }
  function slug(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
  function latestClaim(factionId, status) {
    return data.factionClaims.filter(c => c.factionId === factionId && (!status || c.status === status)).at(-1);
  }
  function factionRankFor(username,factionId){const handle=staffRecord(username)?.gameHandle;return [...(data.factionClaims||[])].reverse().find(claim=>claim.factionId===factionId&&claim.status==='approved'&&(claim.username?.toLowerCase()===String(username).toLowerCase()||claim.characterName?.toLowerCase()===String(username).toLowerCase()||(handle&&claim.characterName?.toLowerCase()===handle.toLowerCase())))?.claimedRank||'Member';}
  function factionRankSummary(username){const handle=staffRecord(username)?.gameHandle;return [...new Map((data.factionClaims||[]).filter(claim=>claim.status==='approved'&&(claim.username?.toLowerCase()===String(username).toLowerCase()||claim.characterName?.toLowerCase()===String(username).toLowerCase()||(handle&&claim.characterName?.toLowerCase()===handle.toLowerCase()))).map(claim=>[claim.factionId,`${claim.factionName}: ${claim.claimedRank}`])).values()].join(' · ')||'No verified faction rank';}
  function chatRooms(){return [{id:'global',name:'Global Arcade Chat',kind:'GLOBAL ROOM',factionId:''},...factionCatalog().map(f=>({id:f.id,name:f.name,kind:f.game.toUpperCase(),factionId:f.id})),...factionCatalog().map(f=>({id:`${f.id}:leaders`,name:`${f.name} · Leaders`,kind:'PRIVATE LEADER ROOM',factionId:f.id,leaderOnly:true}))];}
  function canUseLeaderRoom(room){const role=staffRecord(data.profile.display)?.role,assigned=moderatorAssignmentsFor(data.profile.display).some(item=>item.scope==='platform-chat'||item.scope===`faction:${room.factionId}`),member=liveMemberDirectory.find(item=>String(item.id)===String(data.currentUserId)),membership=(member?.factionMemberships||[]).find(item=>item.factionId===room.factionId),handle=staffRecord(data.profile.display)?.gameHandle,claim=[...(data.factionClaims||[])].reverse().find(item=>item.factionId===room.factionId&&item.status==='approved'&&(item.username?.toLowerCase()===data.profile.display.toLowerCase()||item.characterName?.toLowerCase()===data.profile.display.toLowerCase()||(handle&&item.characterName?.toLowerCase()===handle.toLowerCase()))),rank=String(claim?.claimedRank||'');return Boolean(role==='Owner'||assigned||(membership?.isLeader||membership?.is_leader)||claim&&(/leader|overlord|guildmaster|colonel|boss|underboss/i.test(rank)));}
  function chatRoomAccess(room){if(!data.accountCreated)return 'account';if(room.leaderOnly&&!canUseLeaderRoom(room))return 'leader';const sanction=data.memberOverrides[data.profile.display]||{};if(sanction.status==='banned')return 'banned';if(sanction.status==='suspended'&&sanction.endsAt&&new Date(sanction.endsAt).getTime()>Date.now()&&(sanction.categories||[]).some(category=>['chat','platform'].includes(category)))return 'suspended';return '';}
  function canModerateRoom(roomId){const role=currentStaffRole();if(role==='Owner'||role==='Administrator')return true;const scopes=moderatorAssignmentsFor(data.profile.display).map(item=>item.scope);if(scopes.includes('website')||scopes.includes('platform-chat'))return true;const factionId=String(roomId).replace(/:leaders$/,'');return scopes.includes(`faction:${factionId}`);}
  function isMemberRestricted(username){const record=data.memberOverrides[username]||{};return record.status==='banned'||record.status==='suspended'&&record.endsAt&&new Date(record.endsAt).getTime()>Date.now();}
  function renderPlatformChat(){const roomHost=document.getElementById('platform-room-list'),log=document.getElementById('platform-chat-log');if(!roomHost||!log)return;const allRooms=chatRooms(),publicRooms=allRooms.filter(room=>!room.leaderOnly),leaderRooms=allRooms.filter(room=>room.leaderOnly&&data.accountCreated&&canUseLeaderRoom(room)),rooms=[...publicRooms,...leaderRooms],current=rooms.find(room=>room.id===data.activeChatRoom)||publicRooms[0],restriction=chatRoomAccess(current);if(data.activeChatRoom!==current.id)data.activeChatRoom=current.id;const roomButton=room=>`<button type="button" class="platform-room-button ${room.id===current.id?'active':''} ${room.leaderOnly?'leader':''}" data-platform-room="${esc(room.id)}"><span>${room.leaderOnly?'♙':room.id==='global'?'◎':'⚑'}</span><b>${esc(room.name)}</b></button>`;roomHost.innerHTML=publicRooms.map(roomButton).join('');const leaderHost=document.getElementById('platform-leader-room-list'),leaderGroup=document.getElementById('platform-leader-rooms');if(leaderHost)leaderHost.innerHTML=leaderRooms.map(roomButton).join('');if(leaderGroup){leaderGroup.hidden=!leaderRooms.length;if(leaderRooms.some(room=>room.id===current.id))leaderGroup.open=true;}document.getElementById('platform-room-title').textContent=current.name;document.getElementById('platform-room-kind').textContent=current.kind;const roster=databaseMode?liveMemberDirectory.filter(member=>!current.factionId||(member.factionMemberships||[]).some(entry=>entry.factionId===current.factionId)):[{id:null,name:data.profile.display,rank:current.factionId?factionRankFor(data.profile.display,current.factionId):'Player',level:progress().level},...demoMembers.filter(m=>current.factionId&&m.faction.toLowerCase().includes(current.factionId==='ueeif'?'star citizen':current.factionId==='vampiric-hierarchy'?'vampiric':'house vol')).map(m=>({id:null,name:m.name,rank:m.rank,level:m.level||1}))];const rosterHost=document.getElementById('platform-chat-members'),rosterAside=document.getElementById('platform-roster');const sortedRoster=[...roster].filter(member=>chatRosterFilter!=='active'||livePresenceIds.has(String(member.id))).sort((a,b)=>String(a.name).localeCompare(String(b.name),undefined,{sensitivity:'base'}));const rosterCount=document.getElementById('platform-roster-count');if(rosterCount)rosterCount.textContent=chatRosterFilter==='active'?String(sortedRoster.length):String(roster.length);if(rosterHost)rosterHost.innerHTML=sortedRoster.length?sortedRoster.map(member=>`<button type="button" class="chat-mention-chip" data-chat-mention="${esc(member.name)}" title="Click to mention ${esc(member.name)}"><span class="roster-presence ${livePresenceIds.has(String(member.id))?'is-active':''}"></span><b>${esc(member.name)}</b><small>${esc(member.rank||'Player')} · LVL ${Number(member.level)||1}</small></button>`).join(''):'<div class="roster-empty">'+(chatRosterFilter==='active'?'No players active right now.':'No players in this room yet.')+'</div>';document.querySelectorAll('[data-roster-filter]').forEach(button=>button.classList.toggle('active',button.dataset.rosterFilter===chatRosterFilter));if(rosterAside&&!document.getElementById('platform-roster-toggle')?.isConnected){};const messages=data.platformChats[current.id]||[];log.innerHTML=restriction?`<div class="empty-state">${restriction==='account'?'Create your account to join Platform chat.':restriction==='leader'?'This channel is restricted to verified faction leaders.':'Your chat access is currently restricted by moderation.'}${restriction==='account'?'<button class="button button-primary" data-modal="auth" data-auth-mode="signup">CREATE ACCOUNT</button>':''}</div>`:messages.map(message=>{const own=String(message.author).toLowerCase()===String(data.profile.display).toLowerCase(),staff=canModerateRoom(current.id),authorProfile=liveMemberDirectory.find(member=>String(member.id)===String(message.authorId)),avatar=authorProfile?.avatar?'<img class="chat-message-avatar" src="'+esc(authorProfile.avatar)+'" alt="">':'',controls=`${own?`<button data-edit-chat="${esc(message.id)}">EDIT</button><button data-delete-chat="${esc(message.id)}">DELETE</button>`:''}${staff?`<button data-pin-chat="${esc(message.id)}">${message.pinned?'UNPIN':'PIN'}</button>${!own?`<button data-delete-chat="${esc(message.id)}">REMOVE</button>`:''}`:''}`;return `<article class="platform-message ${message.pinned?'pinned':''}">${avatar}<b>${message.authorId?`<button type="button" class="profile-name-link" data-view-profile="${esc(message.authorId)}">`:''}${esc(message.author)}${message.authorId?'</button>':''} <small>${esc(message.rank||'Player')}</small>${message.pinned?'<span class="pinned-label">PINNED</span>':''}</b><p>${esc(message.text)}</p><time>${new Date(message.createdAt||Date.now()).toLocaleString('en-GB',{dateStyle:'short',timeStyle:'short'})}</time><div class="chat-message-actions">${controls}</div></article>`;}).join('')||'<div class="empty-state">No messages here yet. Start the conversation.</div>';const input=document.querySelector('#platform-chat-form input');if(input)input.disabled=Boolean(restriction);const send=document.querySelector('#platform-chat-form button');if(send)send.disabled=Boolean(restriction);}
  async function refreshLiveChat(roomId, subscribe=true){if(!databaseMode||!data.currentUserId||!roomId)return;try{const backend=await window.VABackendReady,rows=await backend.messages(roomId);data.platformChats[roomId]=rows.reverse().map(row=>({id:row.id,author:row.author_name,authorId:row.author_id,rank:row.rank_name,text:row.body,pinned:Boolean(row.pinned_at),editedAt:row.edited_at,createdAt:row.created_at}));if(data.activeChatRoom===roomId)renderPlatformChat();if(!livePresenceChannel&&data.currentUserId){livePresenceChannel=backend.client.channel('va-platform-presence',{config:{presence:{key:String(data.currentUserId)}}}).on('presence',{event:'sync'},()=>{const state=livePresenceChannel?.presenceState?.()||{};livePresenceIds=new Set(Object.values(state).flat().map(presence=>String(presence.user_id||'' )).filter(Boolean));renderPlatformChat();}).subscribe(async status=>{if(status==='SUBSCRIBED'){await livePresenceChannel.track({user_id:String(data.currentUserId),username:String(data.profile.display||'Player')});}});}if(subscribe&&liveChatRoom!==roomId){if(liveChatChannel)await backend.client.removeChannel(liveChatChannel);liveChatRoom=roomId;liveChatChannel=backend.subscribeMessages(roomId,()=>refreshLiveChat(roomId,false));}}catch(error){if(data.activeChatRoom===roomId){const log=document.getElementById('platform-chat-log');if(log)log.innerHTML='<div class="empty-state">This room is not available to your account.</div>';}console.warn('Chat load failed:',error.message);}}
  async function refreshAdminChatData(){if(!databaseMode||!data.currentUserId)return;const backend=await window.VABackendReady;for(const room of chatRooms()){if(!canModerateRoom(room.id))continue;try{const rows=await backend.messages(room.id);data.platformChats[room.id]=rows.reverse().map(row=>({id:row.id,author:row.author_name,authorId:row.author_id,rank:row.rank_name,text:row.body,pinned:Boolean(row.pinned_at),editedAt:row.edited_at,createdAt:row.created_at}));}catch{}}renderAdminChatReview();}
  function renderAdminChatReview(){const host=document.getElementById('admin-chat-review');if(!host)return;const messages=Object.entries(data.platformChats||{}).flatMap(([roomId,items])=>items.map(item=>({...item,roomId}))).filter(item=>canModerateRoom(item.roomId)).slice(-40).reverse();host.innerHTML=messages.length?messages.map(item=>`<article class="admin-chat-message"><span><b>${esc(item.author)}</b><small>${esc(chatRooms().find(room=>room.id===item.roomId)?.name||item.roomId)} · ${esc(item.rank||'Player')}</small><p>${esc(item.text)}</p></span><button type="button" data-remove-chat-message="${esc(item.roomId)}" data-message-id="${esc(item.id||'')}">REMOVE</button></article>`).join(''):'<div class="empty-state">No messages in the rooms assigned to your staff scope.</div>';}
  function renderSanctions(){const host=document.getElementById('admin-sanctions-list');if(!host)return;const active=Object.entries(data.memberOverrides||{}).filter(([,record])=>['banned','suspended'].includes(record.status)).map(([username,record])=>({username,...record,current:true})),activeNames=new Set(active.map(item=>item.username.toLowerCase())),past=(data.moderationHistory||[]).filter(item=>!activeNames.has(String(item.username).toLowerCase())).map(item=>({...item,endsAt:item.currentEnd,startedAt:item.at,current:false,status:item.action})),rows=[...active,...past];host.innerHTML=rows.length?rows.reverse().map(item=>{const expired=item.status==='suspended'&&item.endsAt&&new Date(item.endsAt).getTime()<=Date.now(),state=item.current?(expired?'EXPIRED':item.status.toUpperCase()):String(item.status||'RESTORED').toUpperCase(),remaining=item.status==='banned'?'No expiry':expired?'Expired':item.current?timeRemaining(item.endsAt):new Date(item.at||item.startedAt||Date.now()).toLocaleDateString('en-GB');return `<article class="sanction-row"><b>${esc(item.username)} <span class="sanction-state ${esc(item.status)}">${esc(state)}</span></b><span>${esc(item.reason||'No reason recorded')} · ${item.status==='suspended'?esc((item.categories||[]).join(', ')||'all access')+' · '+remaining:remaining}</span>${item.current?`<button type="button" data-lift-sanction="${esc(item.username)}">RESTORE ACCESS</button>`:''}</article>`;}).join(''):'<div class="empty-state">No current or previous suspensions or bans.</div>';}
  function timeRemaining(timestamp){const ms=new Date(timestamp||0).getTime()-Date.now();if(ms<=0)return 'Expired';const hours=Math.ceil(ms/3600000);if(hours<24)return `${hours} hour${hours===1?'':'s'} left`;const days=Math.ceil(hours/24);return `${days} day${days===1?'':'s'} left`;}
  function factionClaimForm(forSignup=false) {
    return `<div class="faction-application-list">${factionCatalog().map(f => {
      const claim = forSignup ? null : latestClaim(f.id);
      const checked = Boolean(claim && claim.status !== 'declined');
      const rankControl = f.ranks.length
        ? `<select class="field-select" name="rank-${esc(f.id)}">${f.ranks.map((r,i) => { const label = f.id === 'ueeif' ? `Rank ${5-i} (${i < 5 ? '★'.repeat(5-i)+'☆'.repeat(i) : '☆☆☆☆☆'}) — ${r}` : r; return `<option value="${esc(r)}" ${claim?.claimedRank === r ? 'selected' : ''}>${esc(label)}</option>`; }).join('')}</select>`
        : `<input class="field-input" name="rank-${esc(f.id)}" maxlength="48" value="${esc(claim?.claimedRank || '')}" placeholder="Enter your in-game rank" required>`;
      return `<div class="faction-application-card"><label class="faction-choice"><input type="checkbox" data-faction-select="${esc(f.id)}" ${checked ? 'checked' : ''}><span><b>${esc(f.name)}</b><small>${esc(f.game)}</small></span><i>${checked ? 'SELECTED' : 'SELECT'}</i></label><div class="faction-claim-fields" data-faction-fields="${esc(f.id)}" ${checked ? '' : 'hidden'}><div class="faction-claim-grid"><label>IN-GAME CHARACTER<input class="field-input" name="character-${esc(f.id)}" maxlength="32" value="${esc(claim?.characterName || (forSignup?'':data.profile.display))}" placeholder="Character or player name" required></label><label>CLAIMED FACTION RANK${rankControl}</label></div><small>Self-reported only. A moderator will check this character and rank in game before approval.</small></div></div>`;
    }).join('')}</div>`;
  }
  function wireFactionClaimChoices(container) {
    container.querySelectorAll('[data-faction-select]').forEach(check => {
      const fields = container.querySelector(`[data-faction-fields="${CSS.escape(check.dataset.factionSelect)}"]`);
      const sync = () => {
        fields.hidden = !check.checked;
        fields.querySelectorAll('input,select,textarea').forEach(control => { control.disabled = !check.checked; });
        check.closest('.faction-choice').querySelector('i').textContent = check.checked ? 'SELECTED' : 'SELECT';
      };
      check.addEventListener('change', sync);
      sync();
    });
  }

  function vampiricRankIcon(rank) {
    const skull = `<path class="vh-skull" d="M24 17c-8 0-13 5.4-13 13v4c0 3 2 5 5 7v4h16v-4c3-2 5-4 5-7v-4c0-7.6-5-13-13-13Z"/><ellipse class="vh-eye" cx="19" cy="29" rx="3" ry="3.8"/><ellipse class="vh-eye" cx="29" cy="29" rx="3" ry="3.8"/><path class="vh-nose" d="m24 32-2 4h4Z"/><path class="vh-fang" d="m17 38 3 6 2-6m4 0 2 6 3-6"/>`;
    const icons = {
      'Vampire Overlord': `<svg viewBox="0 0 48 50">${skull}<path class="vh-gold" d="m7 18 3-12 10 8 4-12 4 12 10-8 3 12-4 5H11Z"/><path class="vh-gold-line" d="M10 23h28M15 19l1 3m16-3-1 3"/><path class="vh-spark" d="m40 6 1.4 3 3 .8-3 .9-1.4 3-1.1-3-3-.9 3-.8Z"/></svg>`,
      'Vampire Council': `<svg viewBox="0 0 68 44"><g transform="translate(0 4) scale(.62)">${skull}</g><g transform="translate(20 0) scale(.72)">${skull}</g><g transform="translate(42 4) scale(.62)">${skull}</g></svg>`,
      'Royal Vampire': `<svg viewBox="0 0 48 50">${skull}<path class="vh-silver" d="M10 19q14-8 28 0l-2 4H12Z"/><path class="vh-silver-line" d="M12 21h24M17 18l1 3m12-3-1 3"/><circle class="vh-jewel" cx="24" cy="20" r="2"/></svg>`,
      'Vampire Lord': `<svg viewBox="0 0 48 44"><path class="vh-arch" d="M7 12q17-9 34 0"/><path class="vh-fang" d="M8 13l3 21 3-21Z M15 13l3 25 3-25Z M22 13l3 21 3-21Z M29 13l3 25 3-25Z M36 13l3 21 3-21Z"/><circle class="vh-jewel" cx="24" cy="9" r="2"/></svg>`,
      'Vampire General': `<svg viewBox="0 0 48 44"><path class="vh-arch" d="M9 13q15-8 30 0"/><path class="vh-fang" d="m12 14 5 20 7-24 7 24 5-20"/><path class="vh-gold-line" d="m7 38 34-30"/><circle class="vh-jewel" cx="24" cy="13" r="2"/></svg>`,
      'Vampire': `<svg viewBox="0 0 48 44"><path class="vh-arch" d="M7 11q17 17 34 0"/><path class="vh-fang" d="m13 15 5 20 6-13 6 13 5-20"/><path class="vh-blood" d="M24 27c-1 3-4 5-4 8a4 4 0 0 0 8 0c0-3-3-5-4-8Z"/></svg>`,
      'PureBloods': `<svg viewBox="0 0 48 48"><path class="vh-gold-line" d="M9 10h30M24 10v8"/><path class="vh-fang" d="m13 16 6 25 5-15 5 15 6-25"/><path class="vh-blood" d="M24 3c-2 4-5 6-5 9a5 5 0 0 0 10 0c0-3-3-5-5-9Z"/><path class="vh-spark" d="m39 23 1.2 2.4 2.5.6-2.5.8-1.2 2.4-.8-2.4-2.5-.8 2.5-.6Z"/></svg>`
    };
    return `<span class="vh-rank-icon vh-${slug(rank)}" aria-hidden="true">${icons[rank] || ''}</span>`;
  }
  function openModal(kind, subject='') {
    const back = document.getElementById('modal-backdrop'), title = document.getElementById('modal-title'), eye = document.getElementById('modal-eyebrow'), body = document.getElementById('modal-body');
    if (kind === 'faction-apply') {
      const faction=factionCatalog().find(item=>item.id===subject);if(!faction)return;title.textContent=`Apply to ${faction.name}`;eye.textContent=`${faction.game.toUpperCase()} // STAFF REVIEW`;const prelaunch=faction.id==='volkori-family';body.innerHTML=`<form id="faction-quick-apply"><input type="hidden" name="factionId" value="${esc(faction.id)}"><p>${prelaunch?'Join the pre-launch roster now. GTA VI Online activities will begin when the game’s online mode is available.':'Choose your current in-game rank. Staff will verify your character before adding the faction badge and awarding <b>+250 XP</b>.'}</p><label class="form-field">${prelaunch?'PLAYER / SOCIAL HANDLE':'IN-GAME CHARACTER'}<input class="field-input" name="character" maxlength="40" value="${esc(data.profile.display)}" required></label><label class="form-field">${prelaunch?'PRE-LAUNCH ROLE':'CLAIMED RANK'}<select class="field-select" name="rank" required>${(prelaunch?['Prospective Member']:faction.ranks).map(rank=>`<option>${esc(rank)}</option>`).join('')}</select></label><div class="modal-actions"><button class="button button-secondary" type="button" data-close-modal>Cancel</button><button class="button button-primary" type="submit">SEND APPLICATION ↗</button></div></form>`;body.querySelector('#faction-quick-apply').addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.currentTarget),f=factionCatalog().find(item=>item.id===String(fd.get('factionId')));if(!f)return;if(databaseMode){try{const backend=await window.VABackendReady;if(!data.currentUserId)throw new Error('Sign in and confirm your email before applying.');const keys={'house-volkah':['bekk','la-commander','boq-colonel','sa-general','aj-admiral','council','joh'],'ueeif':['colonel','major','warrant-officer','sergeant','private','recruit'],'vampiric-hierarchy':['vampire-overlord','vampire-council','royal-vampire','vampire-lord','vampire-general','vampire','purebloods'], 'volkori-family':['mob-boss','underboss','capo','lieutenant','soldier','associate','prospective-member']},rank=String(fd.get('rank')),rankKey=keys[f.id]?.[f.ranks.indexOf(rank)];if(!rankKey)throw new Error('This faction rank is not configured yet.');await backend.submitFactionApplication({user_id:data.currentUserId,faction_id:f.id,character_name:String(fd.get('character')).trim(),rank_key:rankKey});const auth=await backend.currentUser();await hydrateBackendUser(backend,auth.user);closeModal();showToast(f.name+' application sent to staff.');return;}catch(error){showToast(error.message||'Application could not be sent.');return;}}data.factionClaims.push({claimId:`claim-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,username:data.profile.display,factionId:f.id,factionName:f.name,game:f.game,characterName:String(fd.get('character')).trim(),claimedRank:String(fd.get('rank')),status:'pending',submittedAt:new Date().toISOString()});persist();renderAdminClaims();renderCommunityMissions();closeModal();showToast(`${f.name} application sent to staff.`);});
    } else if (kind === 'house') {
      title.textContent = 'House of Vol’Kah'; eye.textContent = 'STAR TREK ONLINE // FLEET PROFILE';
      body.innerHTML = `<div class="house-leader-banner"><span class="faction-crest big">V</span><span><small>HOUSE LEADER · IN-GAME CHARACTER</small><b>Vol’Kah</b><i>RANK 7 · JoH — LEADER OF THE HOUSE</i></span></div><article class="house-proclamation"><span class="eyebrow">HOUSE DESCRIPTION</span><h3>⚔️ House of Vol'Kah ⚔️</h3><p>Welcome to the <strong>House of Vol'Kah.</strong></p><p>We do not seek your approval.<br>We do not crave your recognition.<br>But you will come to know our House—<br>The House of Vol'Kah.</p><p>Forged in fire. Tempered by blood.<br>Standing united beneath the shadow of Kahless,<br>reborn in me, Vol'Kah, Heir to Honor,<br>Flame of the Forgotten, and Voice of T'Kuvma.</p><p>We are not merchants.<br>We are not diplomats.<br>We are Klingon.</p><p>Followers of the ways of T'Kuvma the Unforgettable,<br>we uphold the old code, the pure blood path,<br>resisting the softening of our people.</p><p>We embrace battle.<br>We sharpen steel with will.<br>And we never forget who we are.</p><p>This is not a fleet for the weak-hearted or the half-Klingon.<br>This is a House of warriors.<br>This is a House of fire.</p><p>Together, we remain Klingon.<br>Together, we are Vol'Kah.</p><p class="qapla">Qapla'!</p></article><article class="house-recruit"><span class="eyebrow">RECRUITMENT MESSAGE</span><h3>The House calls to the strong.</h3><p>The House of Vol'Kah calls to the strong, the loyal, and the unyielding.<br>We do not recruit cowards or glory chasers.<br>We forge brothers and sisters-in-arms in the fires of battle.</p><p>Do you follow the path of T'Kuvma?<br>Do you still feel the old blood burn in your veins?<br>Do you serve Kahless not with words, but with your blade?</p><strong>Then join us.</strong></article><article class="house-ranks"><div class="card-title-row"><div><span class="eyebrow">STAR TREK ONLINE · CUSTOM FLEET RANKS</span><h3>House rank structure</h3></div><span class="faction-rank">7 · JoH</span></div><div class="house-rank-row"><b>01</b><span>Bekk</span></div><div class="house-rank-row"><b>02</b><span>La' Commander</span></div><div class="house-rank-row"><b>03</b><span>Boq Colonel</span></div><div class="house-rank-row"><b>04</b><span>Sa' General</span></div><div class="house-rank-row"><b>05</b><span>'Aj Admiral</span></div><div class="house-rank-row"><b>06</b><span>Vol'Kah Council Members</span></div><div class="house-rank-row current"><b>07</b><span>JoH — Leader of the House <small>Vol'Kah</small></span></div></article><p class="modal-note">House rank is specific to this Star Trek Online fleet. Volks Arcade global XP and level remain a separate progression system.</p>`;
    } else if (kind === 'ueeif') {
      title.textContent = 'United Empire of Earth Imperial Fleet'; eye.textContent = 'STAR CITIZEN // ORGANIZATION PROFILE';
      body.innerHTML = `<div class="ueeif-profile-banner"><span class="guild-crest crest-ueeif">E</span><span><small>ORG LEADER · STAR CITIZEN HANDLE</small><b>EmperorVolkorian</b><i>FOUNDER · GENERAL · ALL ACCESS</i></span></div><div class="ueeif-current-leader-rank"><span>MEMBER LADDER RANK</span><b>COLONEL · RANK 5</b><small>Separate from the Founder org role. Claim status: ${esc(latestClaim('ueeif')?.status === 'approved' ? 'OWNER CONFIRMED' : 'PENDING IN-GAME VERIFICATION')}</small></div><article class="ueeif-section"><div class="card-title-row"><div><span class="eyebrow">ORG STRUCTURE</span><h3>Roles &amp; permissions</h3></div><span class="preview-chip">ORG ACCESS</span></div><div class="ueeif-role-grid"><div class="ueeif-role-head"><span>ROLE</span><span>ASSIGNED RANK</span><span>PERMISSIONS</span></div><div><b>Founder</b><span>General</span><strong>All Access</strong></div><div><b>Officer</b><span>Officer</span><strong>Manage Members, Ranks &amp; Roles</strong></div><div><b>Recruitment</b><span>Recruiter</span><strong>Manage Applicants</strong></div><div><b>Marketing</b><span>Marketing</span><strong>Manage Branding</strong></div></div></article><article class="ueeif-section"><div class="card-title-row"><div><span class="eyebrow">MEMBER PROGRESSION</span><h3>Ranks ladder</h3></div><span class="faction-rank">0–5</span></div><div class="ueeif-rank-list"><div><b>Rank 5</b><span>★★★★★</span><strong>Colonel</strong></div><div><b>Rank 4</b><span>★★★★☆</span><strong>Major</strong></div><div><b>Rank 3</b><span>★★★☆☆</span><strong>Warrant Officer</strong></div><div><b>Rank 2</b><span>★★☆☆☆</span><strong>Sergeant</strong></div><div><b>Rank 1</b><span>★☆☆☆☆</span><strong>Private</strong></div><div><b>Rank 0</b><span>☆☆☆☆☆</span><strong>Recruit</strong></div></div><p class="ueeif-current-claim">YOUR MEMBER RANK <b>COLONEL · RANK 5</b><small>${esc(latestClaim('ueeif')?.status === 'approved' ? 'Owner confirmed' : 'Pending in-game verification')}</small></p></article><div class="ueeif-tabs" role="tablist" aria-label="UEEIF organization documents"><button type="button" class="ueeif-tab active" role="tab" id="ueeif-tab-history" aria-controls="ueeif-panel-history" aria-selected="true" data-ueeif-tab="history">H · HISTORY</button><button type="button" class="ueeif-tab" role="tab" id="ueeif-tab-manifesto" aria-controls="ueeif-panel-manifesto" aria-selected="false" data-ueeif-tab="manifesto">M · MANIFESTO</button><button type="button" class="ueeif-tab" role="tab" id="ueeif-tab-charter" aria-controls="ueeif-panel-charter" aria-selected="false" data-ueeif-tab="charter">C · CHARTER</button></div><div class="ueeif-tab-panels"><article class="ueeif-section ueeif-history" id="ueeif-panel-history" role="tabpanel" aria-labelledby="ueeif-tab-history" data-ueeif-panel="history"><div class="card-title-row"><div><span class="eyebrow">📜 ORGANIZATION HISTORY</span><h3>United Empire of Earth Imperial Fleet</h3></div></div><section><h4>2945: The Inception</h4><p>The United Empire of Earth Imperial Fleet (UEEIF) was founded by a coalition of retired United Empire of Earth Navy (UEEN) officers, veteran pilots, and corporate security contractors. Witnessing the rising tide of piracy in the Stanton system and the growing Vanduul threat on the frontier, the founders realized that the official military was spread too thin to protect vital corporate and civilian interests.</p></section><section><h4>2948: Claiming the “Imperial” Moniker</h4><p>While modern politicians shy away from the old “Imperial” branding due to the dark history of the Messer Dynasty, the founders deliberately chose the name. For the UEEIF, “Imperial” does not represent tyranny; it represents the absolute peak of human discipline, structural order, and overwhelming military dominance. Operating as an authorized Private Military Company, the fleet adopted the UEEIF designation to signal to clients that they bring official naval-grade discipline to private contracts.</p></section><section><h4>2952: The Pyro Expedition &amp; Expansion</h4><p>As the jump point to the lawless Pyro system became a focal point of corporate interest, the UEEIF expanded its operations. The fleet secured massive defense contracts with major mega-corporations, funding the acquisition of heavy capital ships and specialized fighter wings. No longer just a local security force, the UEEIF established itself as a premier expeditionary military force capable of projecting power into systems where the UEE government has no jurisdiction.</p></section><section><h4>Present Day: Order Through Strength</h4><p>Today, the UEEIF operates across the verse as a lethal deterrent against chaos. We bridge the gap between official military operations and private defense, providing elite escort services, aggressive counter piracy operations, and high-stakes bounty enforcement for those who can afford the best.</p></section></article><article class="ueeif-section ueeif-document" id="ueeif-panel-manifesto" role="tabpanel" aria-labelledby="ueeif-tab-manifesto" data-ueeif-panel="manifesto" hidden><span class="eyebrow">📢 THE UEEIF MANIFESTO</span><h3>Order Through Strength</h3><p>The stars are the final frontier of human achievement, but they are also a breeding ground for lawlessness. As the United Empire of Earth spreads its reach across the systems, the official Navy is stretched thin, leaving trade lanes exposed and corporate assets vulnerable to piracy and alien aggression. The United Empire of Earth Imperial Fleet (UEEIF) exists to fill that void. We are not mere mercenaries; we are an elite Private Military Company built on the pillars of absolute discipline, tactical supremacy, and unyielding order.</p><h4>Our Core Pillars</h4><ul><li><b>Total Security:</b> We establish impenetrable defense cordons around our clients’ assets, cargo, and outposts. Chaos stops where our fleet begins.</li><li><b>Aggressive Enforcement:</b> Through tactical bounty hunting, we actively hunt down and eliminate criminal elements that threaten the stability of the verse.</li><li><b>Naval Discipline:</b> We operate with the strict hierarchy, coordinated fighter wings, and capital ship precision of an active-duty military force.</li></ul><h4>Code of Conduct</h4><ul><li><b>Absolute Loyalty:</b> Every pilot, engineer, and gunner fights for the fleet. We enter the battlespace together, and we leave together.</li><li><b>Contractual Honor:</b> Once the UEEIF accepts an operation, success is the only acceptable outcome. Our word is our ultimate bond.</li><li><b>No Piracy:</b> We are the shield against lawlessness. Any member engaging in unprovoked piracy or criminal actions against civilians will be court-martialed and permanently discharged.</li></ul></article><article class="ueeif-section ueeif-document" id="ueeif-panel-charter" role="tabpanel" aria-labelledby="ueeif-tab-charter" data-ueeif-panel="charter" hidden><span class="eyebrow">📜 THE UEEIF GOVERNING CHARTER</span><h3>Organization Charter</h3><section><h4>Article I · Organization &amp; Purpose</h4><p><b>1.1 Legal Status:</b> The United Empire of Earth Imperial Fleet (UEEIF) operates as a registered, lawful Private Military Company (PMC).</p><p><b>1.2 Mission:</b> Our primary operations dictate the deployment of armed forces for the execution of Security contracts, high-value asset protection, and systemic Bounty Hunting enforcement.</p></section><section><h4>Article II · Code of Conduct &amp; Criminology</h4><p><b>2.1 Lawful Status:</b> All active members must maintain a positive standing with the United Empire of Earth (UEE) authorities.</p><p><b>2.2 Anti-Piracy Mandate:</b> Unprovoked piracy, smuggling of illicit narcotics, and unauthorized assault on civilian vessels are strictly prohibited.</p><p><b>2.3 Collateral Damage:</b> Members must exercise strict fire discipline during operations to prevent unauthorized destruction of non-hostile property or civilian lives.</p></section><section><h4>Article III · Command Structure &amp; Authority</h4><p><b>3.1 The High Command:</b> Full operational, diplomatic, and executive authority rests with the Fleet Commander (Overlord) and designated Fleet Admirals.</p><p><b>3.2 Chain of Command:</b> During active fleet operations (Operations/Events), all pilots, crew, and marines must obey the tactical orders of their assigned Flight Lead or Capital Ship Captain without delay.</p><p><b>3.3 Discipline (Court-Martial):</b> Violation of the Charter will result in disciplinary action, including demotion, suspension, or permanent dishonourable discharge from the UEEIF.</p></section><section><h4>Article IV · Resource Allocation &amp; Loot</h4><p><b>4.1 Contract Payouts:</b> Credits earned via official fleet operations will be distributed fairly based on member participation, role risk, and ship operating costs.</p><p><b>4.2 Salvage &amp; Spoils:</b> Any military salvage, weapons, or cargo captured during active counter-piracy operations belong to the fleet repository before being distributed by High Command.</p></section></article></div><div class="ueeif-join-cta"><a class="button button-primary wide" href="https://robertsspaceindustries.com/en/orgs/UEEIF" target="_blank" rel="noopener noreferrer">Join the UEEIF on RSI ↗</a></div><p class="modal-note">Org rank claims are self-reported until verified in game. These role descriptions are informational in this preview; real permissions must be enforced by an authenticated backend.</p>`;
    } else if (kind === 'vampiric') {
      title.textContent = 'Vampiric Hierarchy'; eye.textContent = 'THE ELDER SCROLLS ONLINE // PLAYER GUILD';
      const ranks=factionCatalog().find(f=>f.id==='vampiric-hierarchy')?.ranks||[];
      body.innerHTML = `<div class="vampiric-banner"><span class="guild-crest crest-vampiric">V</span><span><small>GUILDMASTER</small><b>@EmperorVolkorian</b><i>FOUNDED 19 MAY 2021</i></span></div><article class="vampiric-proclamation"><span class="eyebrow">GUILD BACKGROUND</span><p><strong>Welcome to the Vampiric Hierarchy.</strong> We are an ancient covenant of the night, bound by blood and unified under the eternal rule of Emperor Volkorian. From the shadows of Tamriel, we stalk our prey, master our unholy gifts, and build an empire that will outlast the mortal realms. Whether you are a newly turned PureBlood or a seasoned Lord, your hunger welcomes you home. Join us as we conquer the darkness together.</p></article><article class="ueeif-section vampiric-ranks"><div class="card-title-row"><div><span class="eyebrow">GUILD STRUCTURE</span><h3>Ranks · highest to lowest</h3></div><span class="faction-rank">7 RANKS</span></div>${ranks.map((rank,index)=>`<div class="vampiric-rank-row"><span class="vampiric-rank-number">0${index+1}</span><b>${esc(rank)}${vampiricRankIcon(rank)}</b></div>`).join('')}</article><p class="modal-note">Vampiric Hierarchy is a player guild in The Elder Scrolls Online. Guild ranks are separate from Volks Arcade global XP and level.</p>`;    } else if (kind === 'member') {
      const base = demoMembers.find(member => member.name === subject);
      if (!base) return;
      const member = { ...base, ...(data.memberOverrides[subject] || {}) };
      title.textContent = `Edit ${subject}`; eye.textContent = 'MEMBER RECORD // LOCAL PREVIEW';
      body.innerHTML = `<form id="admin-member-form"><input type="hidden" name="memberId" value="${esc(subject)}"><div class="form-grid"><div class="form-field"><label>GLOBAL LEVEL</label><input class="field-input" type="number" name="level" min="1" max="50" value="${Number(member.level) || 1}" required></div><div class="form-field"><label>GAME RANK</label><input class="field-input" name="rank" maxlength="40" value="${esc(member.rank)}" required></div><div class="form-field"><label>FACTION</label><input class="field-input" name="faction" maxlength="48" value="${esc(member.faction)}" required></div><div class="form-field"><label>GAME</label><input class="field-input" name="game" maxlength="48" value="${esc(member.game)}" required></div><div class="form-field full"><label>BIO</label><textarea class="field-textarea" name="bio" maxlength="180">${esc(member.bio)}</textarea></div></div><div class="modal-actions"><button class="button button-secondary" type="button" data-close-modal>Cancel</button><button class="button button-primary" type="submit">Save member ↗</button></div></form>`;
      document.getElementById('admin-member-form').addEventListener('submit', saveAdminMember);
    } else if (kind === 'google-profile') {
      title.textContent = 'Finish your player profile'; eye.textContent = 'ONE-TIME SETUP // GOOGLE SIGN-IN';
      const suggestedName = data.profile.display || '';
      body.innerHTML = `<div class="auth-preview"><h3>Welcome to Volks Arcade.</h3><p>Choose your player name and add a little profile detail. You can update everything later.</p><form id="google-profile-form"><div class="form-field"><label for="google-display-name">PLAYER DISPLAY NAME · REQUIRED</label><input class="field-input" id="google-display-name" name="display" maxlength="24" minlength="2" value="${esc(suggestedName)}" autocomplete="nickname" required></div><div class="form-field"><label for="google-favorite-games">FAVOURITE GAMES · OPTIONAL</label><input class="field-input" id="google-favorite-games" name="favoriteGames" maxlength="180" placeholder="Star Citizen, ESO…"></div><div class="form-field"><label for="google-player-bio">SHORT BIO · OPTIONAL</label><textarea class="field-textarea" id="google-player-bio" name="bio" maxlength="180" placeholder="Tell the community what you play."></textarea></div><div class="modal-actions"><button class="button button-secondary" type="button" id="google-profile-signout">SIGN OUT</button><button class="button button-primary" type="submit">COMPLETE PROFILE ↗</button></div></form></div>`;
      body.querySelector('#google-profile-form').addEventListener('submit', async e => {
        e.preventDefault(); const fd=new FormData(e.currentTarget), display=String(fd.get('display')||'').trim(), favoriteGames=String(fd.get('favoriteGames')||'').trim(), bio=String(fd.get('bio')||'').trim();
        if(display.length<2){document.getElementById('google-display-name').focus();showToast('Choose a display name with at least 2 characters.');return;}
        const submit=e.currentTarget.querySelector('[type="submit"]');submit.disabled=true;
        try {
          const backend=await window.VABackendReady;
          await backend.saveProfile(data.currentUserId,{username:display,bio,favorite_games:favoriteGames.split(',').map(game=>game.trim()).filter(Boolean).slice(0,12),social_links:{},is_public:true,show_online:true});
          const complete=await backend.completeGoogleProfile(display);
          googleProfileSetupRequired=false;
          await hydrateBackendUser(backend,complete.user);
          closeModal();route('home');showToast('Your player profile is ready. Welcome to Volks Arcade.');
        } catch(error) { showToast('Profile setup could not be saved: '+(error.message||'Please try again.')); submit.disabled=false; }
      });
      body.querySelector('#google-profile-signout').addEventListener('click',async()=>{try{const backend=await window.VABackendReady;await backend.signOut();clearLiveGuestState();localStorage.removeItem(KEY);closeModal();update();route('home');showToast('Signed out.');}catch(error){showToast('Sign out failed: '+(error.message||'Please try again.'));}});
    } else if (kind === 'profile') {
      title.textContent = 'Edit profile'; eye.textContent = databaseMode ? 'PLAYER ID // LIVE ACCOUNT' : 'PLAYER ID // LOCAL PREVIEW';
      body.innerHTML = `<form id="profile-form"><div class="form-grid"><div class="form-field"><label for="display-name">DISPLAY NAME</label><input class="field-input" id="display-name" name="display" maxlength="24" value="${esc(data.profile.display)}" required></div><div class="form-field"><label for="discord-name">DISCORD USERNAME · OPTIONAL</label><input class="field-input" id="discord-name" name="discord" value="${esc(data.profile.discord)}" placeholder="Only shown if you choose"></div><div class="form-field full"><label for="bio">BIO</label><textarea class="field-textarea" id="bio" name="bio" maxlength="180">${esc(data.profile.bio)}</textarea></div><div class="form-field full"><label for="favorite-games-input">FAVOURITE GAMES · COMMA SEPARATED</label><input class="field-input" id="favorite-games-input" name="favoriteGames" value="${esc(data.profile.favoriteGames)}" placeholder="Star Citizen, ..."></div><div class="form-field"><label for="twitch-link">TWITCH URL</label><input class="field-input" id="twitch-link" name="twitch" value="${esc(data.profile.twitch)}" placeholder="Not connected"></div><div class="form-field"><label for="kick-link">KICK URL</label><input class="field-input" id="kick-link" name="kick" value="${esc(data.profile.kick)}" placeholder="Not connected"></div><div class="form-field"><label for="youtube-link">YOUTUBE URL</label><input class="field-input" id="youtube-link" name="youtube" value="${esc(data.profile.youtube)}" placeholder="Not connected"></div><div class="form-field"><label for="instagram-link">INSTAGRAM URL</label><input class="field-input" id="instagram-link" name="instagram" value="${esc(data.profile.instagram)}"></div><div class="form-field"><label for="steam-link">STEAM PROFILE URL</label><input class="field-input" id="steam-link" name="steam" value="${esc(data.profile.steam)}" placeholder="Not connected"></div><div class="form-field"><label for="tiktok-link">TIKTOK URL</label><input class="field-input" id="tiktok-link" name="tiktok" value="${esc(data.profile.tiktok)}"></div><div class="form-field full"><label for="avatar-file">PROFILE IMAGE / LOGO · ${databaseMode?(ownsReward(rewardCatalog.find(item=>item.id==='custom-logo-slot'))?'SLOT READY':'UNLOCK IN VA STORE'):'LOCAL PREVIEW'}</label><input class="field-input" id="avatar-file" type="file" accept="image/jpeg,image/png,image/webp" ${databaseMode&&!ownsReward(rewardCatalog.find(item=>item.id==='custom-logo-slot'))?'disabled':''}><small class="field-hint">Your image appears on your profile card and in the site header. PNG, JPG or WebP · up to 2.8 MB.</small></div></div><fieldset class="form-category profile-branding-category"><legend>PROFILE CUSTOMISATION</legend><p>Upload a personal logo or banner after unlocking its slot in the VA Store.</p><div class="form-grid"><p class="field-hint full">The profile image above uses your custom logo slot.</p><div class="form-field"><label for="profile-banner-file">CUSTOM PROFILE BANNER · ${databaseMode?(ownsReward(rewardCatalog.find(item=>item.id==='custom-banner-slot'))?'SLOT READY':'UNLOCK IN VA STORE'):ownsReward(rewardCatalog.find(item=>item.id==='custom-banner-slot'))?'SLOT READY':'LEVEL 10 + STORE UNLOCK'}</label><input class="field-input" id="profile-banner-file" type="file" accept="image/jpeg,image/png,image/webp" ${databaseMode&&!ownsReward(rewardCatalog.find(item=>item.id==='custom-banner-slot'))?'disabled':!ownsReward(rewardCatalog.find(item=>item.id==='custom-banner-slot'))?'disabled':''}></div><small class="field-hint">PNG, JPG or WebP · up to 5 MB.</small></div></div><div class="profile-banner-position-editor" id="profile-banner-position-editor" ${data.profile.banner?'':'hidden'}><div class="profile-banner-position-heading"><b>POSITION YOUR BANNER</b><span>Drag the image to frame it. Save your profile to apply.</span></div><div class="profile-banner-preview" id="profile-banner-preview" tabindex="0" role="img" aria-label="Drag or use arrow keys to position your profile banner"><img id="profile-banner-preview-image" src="${esc(safeProfileBannerUrl(data.profile.banner))}" alt=""><span id="profile-banner-preview-empty" ${data.profile.banner?'hidden':''}>Choose an image above to position your banner</span></div><div class="profile-banner-position-tools"><span>DRAG TO POSITION</span><button class="button button-secondary" type="button" id="reset-profile-banner-position">RESET</button></div><input type="hidden" name="bannerPositionX" value="${normalizedBannerPosition(data.profile.bannerPosition).x}"><input type="hidden" name="bannerPositionY" value="${normalizedBannerPosition(data.profile.bannerPosition).y}"></div><button type="button" class="text-link" data-profile-store>UNLOCK CUSTOMISATION ↗</button></fieldset><fieldset class="form-category faction-editor"><legend>FACTIONS &amp; GUILDS</legend><p>Choose one or more groups, then claim your current in-game rank. Each application is reviewed separately.</p>${factionClaimForm()}</fieldset><div class="toggle-row"><span>Make profile public<small>Choose which profile details other players can view.</small></span><input type="checkbox" name="public" ${data.profile.public ? 'checked' : ''}></div><div class="toggle-row"><span>Show online status<small>Let other players see if you're around.</small></span><input type="checkbox" name="online" ${data.profile.online ? 'checked' : ''}></div><p class="modal-note">${databaseMode?'Profile details and uploaded images save to your signed-in account.':'Preview changes save in this browser only.'}</p><div class="modal-actions"><button class="button button-secondary" type="button" data-close-modal>Cancel</button><button class="button button-primary" type="submit">${databaseMode?'Save profile ↗':'Save preview ↗'}</button></div></form>`;
      document.getElementById('profile-form').addEventListener('submit', saveProfile);
      body.querySelector('[data-profile-store]')?.addEventListener('click',()=>{closeModal();route('store');});
      wireFactionClaimChoices(document.getElementById('profile-form'));
      const bannerInput=body.querySelector('#profile-banner-file'),bannerEditor=body.querySelector('#profile-banner-position-editor'),bannerPreview=body.querySelector('#profile-banner-preview'),bannerImage=body.querySelector('#profile-banner-preview-image'),bannerEmpty=body.querySelector('#profile-banner-preview-empty'),bannerX=body.querySelector('[name="bannerPositionX"]'),bannerY=body.querySelector('[name="bannerPositionY"]');
      let bannerPreviewObjectUrl='';
      let currentBannerPosition=normalizedBannerPosition(data.profile.bannerPosition);
      const applyBannerPreviewPosition=()=>{if(!bannerImage)return;bannerImage.style.objectPosition=`${currentBannerPosition.x}% ${currentBannerPosition.y}%`;if(bannerX)bannerX.value=currentBannerPosition.x;if(bannerY)bannerY.value=currentBannerPosition.y;};
      if(safeProfileBannerUrl(data.profile.banner)){bannerEditor.hidden=false;bannerEmpty.hidden=true;bannerImage.src=safeProfileBannerUrl(data.profile.banner);}
      applyBannerPreviewPosition();
      bannerInput?.addEventListener('change',()=>{const file=bannerInput.files?.[0];if(!file)return;if(bannerPreviewObjectUrl)URL.revokeObjectURL(bannerPreviewObjectUrl);bannerPreviewObjectUrl=URL.createObjectURL(file);bannerImage.src=bannerPreviewObjectUrl;bannerEditor.hidden=false;bannerEmpty.hidden=true;currentBannerPosition={x:50,y:50};applyBannerPreviewPosition();});
      bannerPreview?.addEventListener('pointerdown',event=>{if(event.button!==undefined&&event.button!==0)return;event.preventDefault();bannerPreview.setPointerCapture?.(event.pointerId);const startX=event.clientX,startY=event.clientY,startPosition={...currentBannerPosition},rect=bannerPreview.getBoundingClientRect();const move=e=>{currentBannerPosition=normalizedBannerPosition({x:startPosition.x-(e.clientX-startX)/Math.max(1,rect.width)*100,y:startPosition.y-(e.clientY-startY)/Math.max(1,rect.height)*100});applyBannerPreviewPosition();};const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);window.removeEventListener('pointercancel',stop);};window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop,{once:true});window.addEventListener('pointercancel',stop,{once:true});});
      bannerPreview?.addEventListener('keydown',event=>{const step=event.shiftKey?10:2,delta={ArrowLeft:[step,0],ArrowRight:[-step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[event.key];if(!delta)return;event.preventDefault();currentBannerPosition=normalizedBannerPosition({x:currentBannerPosition.x+delta[0],y:currentBannerPosition.y+delta[1]});applyBannerPreviewPosition();});
      body.querySelector('#reset-profile-banner-position')?.addEventListener('click',()=>{currentBannerPosition={x:50,y:50};applyBannerPreviewPosition();});
    } else if (kind === 'settings') {
      title.textContent = 'Settings'; eye.textContent = 'PLAYER PREFERENCES';
      body.innerHTML = `<form id="settings-form"><div class="toggle-row"><span>Public profile<small>Allow your player card to appear in the member directory.</small></span><input type="checkbox" name="profilePublic" ${data.settings.profilePublic ? 'checked' : ''}></div><div class="toggle-row"><span>Show activity<small>Show recent arcade activity on your profile.</small></span><input type="checkbox" name="showActivity" ${data.settings.showActivity ? 'checked' : ''}></div><div class="toggle-row"><span>Show online status<small>Display the green online indicator.</small></span><input type="checkbox" name="showOnline" ${data.settings.showOnline ? 'checked' : ''}></div><div class="toggle-row"><span>Reduce motion<small>Limit decorative animations in this preview.</small></span><input type="checkbox" name="reducedMotion" ${data.settings.reducedMotion ? 'checked' : ''}></div><p class="modal-note">Preferences are stored locally in this browser. You can reset this preview by clearing this site's browser storage.</p><div class="modal-actions"><button class="button button-primary" type="submit">Save settings ↗</button></div></form><div class="modal-actions"><button class="button button-secondary" type="button" id="admin-from-settings">OPEN ADMIN PREVIEW ↗</button></div>`;
      document.getElementById('settings-form').addEventListener('submit', e => { e.preventDefault(); const fd = new FormData(e.currentTarget); data.settings = Object.fromEntries(['profilePublic','showActivity','showOnline','reducedMotion'].map(k => [k, fd.has(k)])); persist(); updateProfilePage(); closeModal(); showToast('Local settings saved.'); });
      document.getElementById('admin-from-settings').addEventListener('click', () => { closeModal(); route('admin'); });
    
} else if (kind === 'password-reset') {
      title.textContent = 'Set a new password'; eye.textContent = 'ACCOUNT RECOVERY // SUPABASE';
      body.innerHTML = '<form id="password-reset-form"><p>Choose a new password for your Volks Arcade account.</p><div class="form-field"><label for="password-reset-new">NEW PASSWORD</label><input class="field-input" id="password-reset-new" type="password" minlength="8" autocomplete="new-password" placeholder="Choose a password (8+ characters)" required></div><div class="form-field"><label for="password-reset-confirm">CONFIRM NEW PASSWORD</label><input class="field-input" id="password-reset-confirm" type="password" minlength="8" autocomplete="new-password" placeholder="Enter it again" required></div><div class="modal-actions"><button class="button button-secondary" type="button" data-close-modal>Cancel</button><button class="button button-primary" type="submit">UPDATE PASSWORD</button></div></form>';
      body.querySelector('#password-reset-form').addEventListener('submit', async e => {
        e.preventDefault();
        const password = body.querySelector('#password-reset-new').value, confirm = body.querySelector('#password-reset-confirm').value;
        if (password !== confirm) { showToast('The passwords do not match.'); return; }
        try {
          const backend = await window.VABackendReady;
          await backend.updatePassword(password);
          const auth = await backend.currentUser();
          if (auth.user) await hydrateBackendUser(backend, auth.user);
          closeModal();
          showToast('Password updated successfully. You are signed in.');
        } catch (error) { showToast(error.message || 'Password could not be updated. Request a new reset link and try again.'); }
      });
} else if (kind === 'auth') {
      const startingMode=subject==='signup'?'signup':'signin';
      const modScopes=[['website','Website'],['platform-chat','Platform Chat'],['discord','Discord'],['tiktok','TikTok'],['twitch','Twitch'],['kick','Kick'],...factionCatalog().map(f=>[`faction:${f.id}`,f.name])];
      title.textContent = startingMode==='signup'?'Create account':'Sign in'; eye.textContent = databaseMode ? 'ACCOUNT ACCESS // LIVE DATABASE' : 'ACCOUNT ACCESS // PREVIEW';
      
      body.innerHTML = `<div class="auth-preview auth-simple"><span class="auth-brandmark" aria-hidden="true">VA</span><div class="auth-tabs"><button type="button" class="${startingMode==='signin'?'active':''}" data-auth-tab="signin">SIGN IN</button><button type="button" class="${startingMode==='signup'?'active':''}" data-auth-tab="signup">CREATE ACCOUNT</button></div><h3 id="auth-heading">${startingMode==='signup'?'Create your account':'Welcome back'}</h3><p id="auth-intro-copy">${startingMode==='signup'?'Choose your player name, email and password. Set up the rest later.':'Sign in with your email and password.'}</p><button class="google-auth-button" id="auth-google" type="button">Continue with Google</button><small class="auth-google-note" id="auth-google-note">First-time players choose a display name to finish their Google account.</small><form id="auth-preview-form"><div class="form-field" id="auth-username-field" ${startingMode==='signup'?'':'hidden'}><label for="auth-username">PLAYER NAME</label><input class="field-input" id="auth-username" name="username" maxlength="24" placeholder="Choose a display name" required></div><div class="form-field"><label for="auth-email">EMAIL ADDRESS</label><input class="field-input" id="auth-email" name="email" type="email" maxlength="254" autocomplete="email" placeholder="you@example.com" required></div><div class="form-field"><label for="auth-password">PASSWORD</label><input class="field-input" id="auth-password" name="password" type="password" minlength="8" autocomplete="new-password" placeholder="Choose a password (8+ characters)" required></div><button class="auth-resend-button" id="auth-resend" type="button" ${startingMode==='signup'?'hidden':''}>Resend confirmation email</button><button class="auth-resend-button" id="auth-password-reset" type="button" ${startingMode==='signup'?'hidden':''}>Forgot your password?</button><div id="auth-signup-fields" ${startingMode==='signup'?'':'hidden'}><div class="form-field" id="auth-confirm-field"><label for="auth-password-confirm">CONFIRM PASSWORD</label><input class="field-input" id="auth-password-confirm" name="passwordConfirm" type="password" minlength="8" autocomplete="new-password" placeholder="Enter it again"></div><details class="signup-advanced"><summary>Optional setup · groups, supporter &amp; staff requests</summary><fieldset class="form-category faction-signup-category"><legend>FACTIONS &amp; GUILDS</legend><p>Apply to the groups you belong to. Rank claims go to staff for in-game verification.</p>${factionClaimForm(true)}</fieldset><label class="auth-support-choice website-plan-choice">VOLKS ARCADE WEBSITE MEMBERSHIP · OPTIONAL<select id="signup-membership-plan"><option value="">No website subscription selected</option><option value="Basic Member subscription">Basic Member · £3.99/month</option><option value="Elite Member subscription">Elite Member · £9.99/month</option><option value="Premium Member subscription">Premium Member · £29.99/month</option><option value="VolksArcade Legacy Member subscription">VolksArcade Legacy Member · £99.99/year</option></select><small class="field-hint">Create your account first. Continue to PayPal checkout on the Premium page afterwards.</small></label><fieldset class="optional-community-box"><legend>ALREADY A SUPPORTER?</legend><label class="optional-toggle"><input type="checkbox" id="supporter-interest"> <span>Yes — ask staff to verify my existing subscription or donation</span></label><div id="supporter-options" hidden><label class="auth-support-choice">SUPPORT TYPE<select id="signup-support-type"><option value="">Choose a platform</option><option value="Twitch subscription">Twitch subscription</option><option value="Kick subscription">Kick subscription</option><option value="YouTube membership">YouTube membership</option><option value="PayPal website subscription">PayPal website subscription</option><option value="One-time PayPal donation">One-time PayPal donation</option><option value="Other">Other membership</option></select><input class="field-input" id="signup-other-support" name="otherSupportPlatform" maxlength="40" placeholder="Enter platform name" hidden></label><div class="form-field" id="access-code-field" hidden><label for="signup-access-code">OPTIONAL PREMIUM ACCESS CODE</label><input class="field-input" id="signup-access-code" name="accessCode" autocomplete="off" placeholder="Code (validated after account setup)"><small class="field-hint">The code will be included with your private staff review request.</small></div></div></fieldset><fieldset class="form-category moderator-signup-category"><legend>MODERATOR APPLICATION</legend><label class="optional-toggle"><input type="checkbox" id="moderator-interest"> <span>Apply to moderate one or more areas</span></label><div id="moderator-options" class="moderator-request-options" hidden><small>Choose each area you can help with. An admin reviews every application.</small><div class="moderator-scope-choices"><span class="scope-label">WEBSITE &amp; PLATFORM AREAS</span>${modScopes.filter(([value])=>!value.startsWith('faction:')).map(([value,label])=>`<label><input type="checkbox" name="modScopes" value="${esc(value)}"><span>${esc(label)}</span></label>`).join('')}<span class="scope-label">FACTION MODERATION AREAS</span>${modScopes.filter(([value])=>value.startsWith('faction:')).map(([value,label])=>`<label><input type="checkbox" name="modScopes" value="${esc(value)}"><span>${esc(label)}</span></label>`).join('')}</div></div></fieldset></details></div><div class="auth-actions"><button class="button button-primary" type="submit" id="auth-submit">${startingMode==='signup'?'CREATE ACCOUNT':'SIGN IN'}</button></div></form><small class="auth-secure-note">Secure sign-in · your password is protected.</small><a class="auth-privacy-link" href="privacy.html" target="_blank" rel="noopener noreferrer">READ THE PRIVACY POLICY ↗</a></div>`;
      const form=document.getElementById('auth-preview-form'),signupFields=document.getElementById('auth-signup-fields');
      const passwordInput=document.getElementById('auth-password'),confirmInput=document.getElementById('auth-password-confirm'),usernameInput=document.getElementById('auth-username');passwordInput.autocomplete=startingMode==='signup'?'new-password':'current-password';usernameInput.required=startingMode==='signup';passwordInput.minLength=startingMode==='signup'?8:1;document.getElementById('auth-username-field').hidden=startingMode!=='signup';document.getElementById('auth-confirm-field').hidden=startingMode!=='signup';
      wireFactionClaimChoices(form);
      body.querySelectorAll('[data-auth-tab]').forEach(tab=>tab.addEventListener('click',()=>{const signup=tab.dataset.authTab==='signup';body.querySelectorAll('[data-auth-tab]').forEach(t=>t.classList.toggle('active',t===tab));signupFields.hidden=!signup;document.getElementById('auth-resend').hidden=signup;document.getElementById('auth-password-reset').hidden=signup;usernameInput.required=signup;confirmInput.required=signup;passwordInput.minLength=signup?8:1;passwordInput.autocomplete=signup?'new-password':'current-password';document.getElementById('auth-heading').textContent=signup?'Create your account':'Welcome back';document.getElementById('auth-intro-copy').textContent=signup?'Choose your player name, email and password. Set up the rest later.':'Sign in with your email and password.';document.getElementById('auth-username-field').hidden=!signup;document.getElementById('auth-confirm-field').hidden=!signup;document.getElementById('auth-submit').textContent=signup?'CREATE ACCOUNT':'SIGN IN';title.textContent=signup?'Create your player profile':'Sign in / create account';}));
      confirmInput.required=startingMode==='signup';
      document.getElementById('auth-google-note').textContent='New Google accounts choose a player name before entering the site.';
      document.getElementById('auth-google').addEventListener('click',async()=>{if(!databaseMode){showToast('Google sign-in is only available on the live account service.');return;}const config=window.VOLKS_ARCADE_BACKEND;if(!config?.googleOAuthEnabled){showToast('Google sign-in needs the owner to connect a Google OAuth client in Supabase first.');return;}try{const backend=await window.VABackendReady;await backend.signInWithGoogle();}catch(error){showToast(error.message||'Google sign-in could not start.');}});

      document.getElementById('auth-password-reset').addEventListener('click',async()=>{
        const email=String(document.getElementById('auth-email').value||'').trim();
        if(!email){document.getElementById('auth-email').focus();showToast('Enter your account email first.');return;}
        if(!databaseMode){showToast('Password reset is available on live accounts.');return;}
        try{const backend=await window.VABackendReady;await backend.requestPasswordReset(email);showToast('If an account uses that email, a reset link has been sent. Check your inbox and spam folder.');}
        catch(error){showToast(error.message||'A reset link could not be sent. Please try again later.');}
      });
      document.getElementById('auth-resend').addEventListener('click',async()=>{const email=String(document.getElementById('auth-email').value||'').trim();if(!email){document.getElementById('auth-email').focus();showToast('Enter the email address used to create the account.');return;}if(!databaseMode){showToast('Email confirmation is not connected in preview mode.');return;}const button=document.getElementById('auth-resend');button.disabled=true;try{const backend=await window.VABackendReady;await backend.resendSignupConfirmation(email);showToast('If that account still needs confirmation, a new email has been sent. Check spam and junk too.');}catch(error){const message=String(error.message||'');showToast(/rate limit|too many/i.test(message)?'Email sending is temporarily rate-limited. Wait a while before trying again.':message||'Confirmation email could not be resent.');}finally{window.setTimeout(()=>{if(button.isConnected)button.disabled=false;},60000);}});
      document.getElementById('supporter-interest').addEventListener('change',e=>{document.getElementById('supporter-options').hidden=!e.target.checked;});
      document.getElementById('signup-support-type').addEventListener('change',e=>{document.getElementById('access-code-field').hidden=!e.target.value;const other=document.getElementById('signup-other-support');other.hidden=e.target.value!=='Other';other.required=e.target.value==='Other';});
      document.getElementById('moderator-interest').addEventListener('change',e=>{document.getElementById('moderator-options').hidden=!e.target.checked;});
      form.addEventListener('submit',async e=>{
        e.preventDefault();
        const signup=!signupFields.hidden,fd=new FormData(form),email=String(fd.get('email')||'').trim(),username=String(fd.get('username')||'').trim(),chosen=document.getElementById('signup-support-type').value,signupPlan=document.getElementById('signup-membership-plan').value,otherSource=String(fd.get('otherSupportPlatform')||'').trim(),supportPlatform=chosen==='Other'?otherSource:chosen,codeInput=document.getElementById('signup-access-code'),accessCode=codeInput.value.trim(),hasCode=Boolean(accessCode),supporterRequested=document.getElementById('supporter-interest').checked,modRequested=document.getElementById('moderator-interest').checked,scopes=Array.from(form.querySelectorAll('[name="modScopes"]:checked')).map(input=>input.value);
        if(signup&&passwordInput.value!==confirmInput.value){confirmInput.setCustomValidity('Passwords do not match.');confirmInput.reportValidity();confirmInput.setCustomValidity('');return;}
        if(signup&&modRequested&&!scopes.length){showToast('Choose at least one moderation area.');return;}
        if(signup&&supporterRequested&&!chosen){showToast('Choose the platform or support type for staff to verify.');return;}
        if(signup&&supporterRequested&&chosen==='Other'&&!otherSource){showToast('Enter the name of the other subscription or support platform.');return;}
        if(signup&&!username)return;
        if(!email){showToast('Enter the email for your player account.');return;}
        if(!databaseMode){showToast('Account services are unavailable right now. Please try again shortly.');return;}
        if(databaseMode){
          try {
            const backend=await window.VABackendReady;
            const auth=signup?await backend.signUp(email,passwordInput.value,username):await backend.signIn(email,passwordInput.value);
            if(signup&&!auth.session){passwordInput.value='';confirmInput.value='';body.querySelector('[data-auth-tab="signin"]').click();showToast('Check your inbox and spam folder for the confirmation email. You can resend it from this screen if it never arrived.');return;}
            await hydrateBackendUser(backend,auth.user);
            if(signup){
              const keys={'house-volkah':['bekk','la-commander','boq-colonel','sa-general','aj-admiral','council','joh'],'ueeif':['colonel','major','warrant-officer','sergeant','private','recruit'],'vampiric-hierarchy':['vampire-overlord','vampire-council','royal-vampire','vampire-lord','vampire-general','vampire','purebloods'], 'volkori-family':['mob-boss','underboss','capo','lieutenant','soldier','associate','prospective-member']};
              for(const check of form.querySelectorAll('[data-faction-select]:checked')){const fid=check.dataset.factionSelect,f=factionCatalog().find(item=>item.id===fid),rankName=String(fd.get('rank-'+fid)||''),rankIndex=f?.ranks.indexOf(rankName)??-1,rankKey=keys[fid]?.[rankIndex];if(!f||!rankKey)continue;await backend.submitFactionApplication({user_id:auth.user.id,faction_id:fid,character_name:String(fd.get('character-'+fid)||username).trim(),rank_key:rankKey});}
              if(supporterRequested&&chosen){await backend.submitSupportApplication({user_id:auth.user.id,category:/donat/i.test(chosen)?'donation':'subscription',provider:supportPlatform,plan_key:signupPlan||null,external_reference:null,access_code:hasCode?accessCode:null});}
              if(modRequested&&scopes.length)await backend.submitModeratorApplication({user_id:auth.user.id,requested_scopes:scopes,decisions:Object.fromEntries(scopes.map(scope=>[scope,'pending']))});
            }
          } catch(error) { showToast('Account setup failed: '+(error.message||'Please try again.'));return;}
        }
        persist();passwordInput.value='';confirmInput.value='';codeInput.value='';closeModal();update();route(signup&&signupPlan?'premium':'home');
        if(signup&&signupPlan){const planType=document.querySelector('#premium-application-form [name="type"]');if(planType)planType.value=signupPlan;document.getElementById('support-volks-panel')?.scrollIntoView({behavior:'smooth',block:'start'});showToast(`${username}'s preview profile is ready. Continue with the selected website membership on PayPal.`);}
        else showToast(signup?(databaseMode?'Your player account and selected requests are connected to the database.':'Preview profile created. Faction and support requests are waiting for review.'):(databaseMode?'Signed in. Your player account is synced.':'This preview has no connected account service yet.'));
      });
    }
    back.classList.add('open'); back.setAttribute('aria-hidden','false');
  }
  async function saveProfile(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), p = data.profile, oldDisplay = p.display;
    ['display','bio','favoriteGames','discord','twitch','kick','youtube','steam','instagram','tiktok'].forEach(k => { if (fd.has(k)) p[k] = String(fd.get(k)).trim(); });
    const ownerRecord = data.staffAccess.find(person => person.role === 'Owner' && person.username.toLowerCase() === oldDisplay.toLowerCase());
    if (ownerRecord && oldDisplay !== p.display) ownerRecord.username = p.display;
    p.public = fd.has('public'); p.online = fd.has('online'); p.bannerPosition=normalizedBannerPosition({x:fd.get('bannerPositionX'),y:fd.get('bannerPositionY')});
    const catalog = factionCatalog();
    e.currentTarget.querySelectorAll('[data-faction-select]:checked').forEach(check => {
      const faction = catalog.find(item => item.id === check.dataset.factionSelect);
      if (!faction) return;
      const characterName = String(fd.get(`character-${faction.id}`) || '').trim();
      const claimedRank = String(fd.get(`rank-${faction.id}`) || '').trim();
      const latest = latestClaim(faction.id);
      if (latest && latest.characterName === characterName && latest.claimedRank === claimedRank && latest.status !== 'declined') return;
      data.factionClaims.push({ claimId:`claim-${Date.now()}-${Math.random().toString(36).slice(2,8)}`, username:p.display, factionId:faction.id, factionName:faction.name, game:faction.game, characterName, claimedRank, status:'pending', submittedAt:new Date().toISOString() });
    });
    const commit = async () => {
      if(databaseMode){
        try {
          const backend=await window.VABackendReady;
          if(!data.currentUserId) throw new Error('Sign in before saving your profile.');
          await backend.saveProfile(data.currentUserId,{
            username:p.display,bio:p.bio,
            favorite_games:String(p.favoriteGames||'').split(',').map(game=>game.trim()).filter(Boolean).slice(0,12),
            social_links:{discord:p.discord,twitch:p.twitch,kick:p.kick,youtube:p.youtube,steam:p.steam,tiktok:p.tiktok,instagram:p.instagram},
            avatar_url:p.logo||p.avatar||null,banner_url:p.banner||null,banner_position:p.bannerPosition,
            is_public:p.public,show_online:p.online
          });
        } catch(error) { showToast('Profile could not be saved: '+(error.message||'Please try again.')); return; }
      }
      persist(); update();
      if(databaseMode){refreshRecentSignups();if(can(currentStaffRole(),'manageMembers'))refreshMemberDirectory();}
      closeModal(); showToast(databaseMode?'Player profile saved to your account.':'Player profile saved to this browser.');
    };
    const logoUnlocked=ownsReward(rewardCatalog.find(item=>item.id==='custom-logo-slot'));
    const bannerUnlocked=ownsReward(rewardCatalog.find(item=>item.id==='custom-banner-slot'));
    const uploads=[
      {file:document.getElementById('avatar-file')?.files?.[0],key:'logo',slot:'logo',unlocked:logoUnlocked},
      {file:document.getElementById('profile-banner-file')?.files?.[0],key:'banner',slot:'banner',unlocked:bannerUnlocked}
    ].filter(item=>item.file);
    if(uploads.some(item=>!item.unlocked)){showToast('Unlock that image slot in the VA Store before uploading.');return;}
    const acceptedTypes=new Set(['image/jpeg','image/png','image/webp']);
    if(uploads.some(item=>!acceptedTypes.has(item.file.type))){showToast('Choose a PNG, JPG or WebP image.');return;}
    const oversizedUpload=uploads.find(item=>item.file.size>(item.slot==='banner'?5000000:2800000));if(oversizedUpload){showToast(oversizedUpload.slot==='banner'?'Profile banners must be 5 MB or smaller.':'Profile logos must be 2.8 MB or smaller.');return;}
    if(databaseMode&&uploads.length){
      try{
        const backend=await window.VABackendReady;
        if(!data.currentUserId)throw new Error('Sign in before uploading a profile image.');
        for(const item of uploads){
          const uploaded=await backend.uploadProfileImage(data.currentUserId,item.slot,item.file);
          if(item.slot==='logo'){p.logo=uploaded.publicUrl;p.avatar=uploaded.publicUrl;}
          if(item.slot==='banner')p.banner=uploaded.publicUrl;
        }
      }catch(error){showToast('Image upload failed: '+(error.message||'Please try again.'));return;}
      await commit();
      return;
    }
    if(!uploads.length){await commit();return;}
    try{
      const entries=await Promise.all(uploads.map(item=>new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve([item.key,reader.result]);
        reader.onerror=reject;
        reader.readAsDataURL(item.file);
      })));
      for(const [key,value] of entries){p[key]=value;if(key==='logo')p.avatar=value;}
      await commit();
    }catch{showToast('That image could not be loaded. Try a different file.');}
  }
  function saveAdminMember(e) {
    e.preventDefault(); const fd = new FormData(e.currentTarget), id = String(fd.get('memberId'));
    data.memberOverrides[id] = { ...(data.memberOverrides[id] || {}), level:Math.max(1,Math.min(50,Number(fd.get('level')) || 1)), rank:String(fd.get('rank')).trim(), faction:String(fd.get('faction')).trim(), game:String(fd.get('game')).trim(), bio:String(fd.get('bio')).trim() };
    persist(); renderAdminMembers(); renderMembers(); closeModal(); showToast(`${id}'s preview profile updated.`);
  }
  function closeModal() { if(googleProfileSetupRequired){showToast('Complete your player profile before continuing, or sign out.');return;} const back = document.getElementById('modal-backdrop'); back.classList.remove('open'); back.setAttribute('aria-hidden','true'); }
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('signout-button').addEventListener('click',async()=>{try{const backend=await window.VABackendReady;if(livePresenceChannel){await backend.client.removeChannel(livePresenceChannel);livePresenceChannel=null;livePresenceIds.clear();}await backend.signOut();clearLiveGuestState();localStorage.removeItem(KEY);update();route('home');showToast('Signed out.');}catch(error){showToast('Sign out failed: '+(error.message||'Please try again.'));}});
  document.getElementById('modal-backdrop').addEventListener('click', e => { if (e.target.id === 'modal-backdrop' || e.target.closest('[data-close-modal]')) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeGame(); closeDrawer(); } });

  async function buyReward(id) {
    const item=rewardCatalog.find(reward=>reward.id===id);if(!item)return;
    if(ownsReward(item)){showToast(`${item.name} is already in your collection.`);return;}
    if(progress().level<item.level){showToast(`Reach level ${item.level} to unlock this reward.`);return;}
    if(data.wallet<item.cost){showToast(`You need ${num(item.cost-data.wallet)} more VA Coins for that reward.`);return;}
    if(databaseMode){try{const backend=await window.VABackendReady;await backend.purchaseStoreItem(item.id);await refreshBackendWallet(backend);showToast(item.unlockOnly?`${item.name} unlocked. Edit your profile to use it.`:`${item.name} added to your collection. Equip it from the store.`);}catch(error){showToast(error.message||'This reward could not be purchased.');}return;}
    data.wallet-=item.cost;data.owned.push(item.id);persist();update();showToast(item.unlockOnly?`${item.name} unlocked. Edit your profile to use it.`:`${item.name} added to your collection. Equip it from the store.`);
  }
  async function equipReward(id){
    const item=rewardCatalog.find(reward=>reward.id===id);if(!item||item.unlockOnly||!ownsReward(item))return;
    const next={...(data.equipped||{})};if(next[item.kind]===item.id)delete next[item.kind];else next[item.kind]=item.id;
    if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;data.equipped=await backend.saveEquippedCosmetics(next)||next;}catch(error){showToast(error.message||'That cosmetic could not be saved to your profile.');return;}}
    else data.equipped=next;
    persist();update();if(databaseMode&&document.getElementById('page-members')?.classList.contains('active'))void refreshMemberDirectory();
    showToast(data.equipped[item.kind]===item.id?item.name+' equipped on your profile.':item.name+' removed from your profile.');
  }
  document.getElementById('edit-faves').addEventListener('click', () => openModal('profile'));

  const demoMembers = [];
  async function openPublicMemberProfile(id) {
    let member=liveMemberDirectory.find(item=>String(item.id)===String(id));
    if(databaseMode&&data.currentUserId){
      try{
        const backend=await window.VABackendReady;
        const profile=await backend.publicMemberProfile(id);
        if(profile?.user_id){
          const xp=Number(profile.lifetime_xp)||0,level=levelFor(xp).level;liveDonatorUserIds=new Set((await backend.memberDonatorIds()||[]).map(donorId=>String(donorId)));liveVaPlusUserIds=new Set((await backend.memberVaPlusIds()||[]).map(supporterId=>String(supporterId)));const socialRows=await backend.publicMemberSocialBadges();liveMemberSocialBadges=new Map();for(const row of socialRows||[]){const key=String(row.user_id);liveMemberSocialBadges.set(key,[...(liveMemberSocialBadges.get(key)||[]),row.provider]);}
          const ranks={ 'house-volkah':['bekk','la-commander','boq-colonel','sa-general','aj-admiral','council','joh'], ueeif:['colonel','major','warrant-officer','sergeant','private','recruit'], 'vampiric-hierarchy':['vampire-overlord','vampire-council','royal-vampire','vampire-lord','vampire-general','vampire','purebloods'], 'volkori-family':['mob-boss','underboss','capo','lieutenant','soldier','associate','prospective-member'] };
          const affiliations=(profile.faction_memberships||[]).map(row=>{const faction=factionCatalog().find(item=>item.id===row.faction_id),rankIndex=ranks[row.faction_id]?.indexOf(row.rank_key)??-1;return {faction:faction?.name||row.faction_id,factionId:row.faction_id,game:faction?.game||'',rank:faction?.ranks[rankIndex]||row.rank_key,isLeader:Boolean(row.is_leader)};});
          member={...(member||{}),id:profile.user_id,name:profile.username,initial:(profile.username?.[0]||'P').toUpperCase(),color:member?.color||'avatar-cyan',avatar:profile.avatar_url||'',banner:profile.equipped_cosmetics?._banner_url||'',bannerPosition:profile.equipped_cosmetics?._banner_position||{x:50,y:50},equippedCosmetics:profile.equipped_cosmetics||{},level,xp,faction:affiliations.map(row=>row.faction).join(' · ')||'Independent',factionMemberships:affiliations,game:(profile.favorite_games||[]).join(' · ')||'Multi-game',favoriteGames:Array.isArray(profile.favorite_games)?profile.favorite_games:[],bio:profile.bio||'Arcade player.',online:Boolean(profile.show_online),isDonator:liveDonatorUserIds.has(String(profile.user_id)),isVaPlus:liveVaPlusUserIds.has(String(profile.user_id)),socialBadges:(liveMemberSocialBadges.get(String(profile.user_id))||[]).map(provider=>provider==='twitch'?'Twitch Supporter':'YouTube Supporter')};
        }
      }catch(error){console.warn('Public player profile could not load:',error.message);}
    }
    if(!member){showToast('This player’s profile is private or unavailable.');return;}
    let memberWeeklyAwards=[];
    if(databaseMode&&member.id){try{const backend=await window.VABackendReady;memberWeeklyAwards=await backend.weeklyGameWinnerAchievements(member.id)||[];}catch(error){console.warn('Weekly game achievements could not load:',error.message);}}
    const back=document.getElementById('modal-backdrop'),title=document.getElementById('modal-title'),eye=document.getElementById('modal-eyebrow'),body=document.getElementById('modal-body');
    const level=levelFor(Number(member.xp)||0),percent=Math.max(0,Math.min(100,Math.round(((Number(member.xp)||0)-level.floor)/Math.max(1,level.ceiling-level.floor)*100)));
    const factions=(member.factionMemberships||[]).map((item,index)=>'<article class="profile-org-card"><span class="profile-org-index">'+String(index+1).padStart(2,'0')+'</span><span class="profile-org-crest">'+esc((item.faction||'F').slice(0,1))+'</span><span class="profile-org-copy"><b>'+esc(item.faction)+'</b><small>'+esc(item.game||'COMMUNITY ORGANIZATION')+'</small></span><span class="profile-org-rank"><b>'+esc(item.rank||'Member')+'</b><small>'+(item.isLeader?'ORG LEADER':'MEMBER')+'</small></span></article>').join('');
    const memberStaffRole=staffRecord(member.name)?.role;const badges=[levelTitle(Number(member.level)||1),...((member.factionMemberships||[]).length?['Faction Member']:[]),...weeklyGameAchievementLabels(memberWeeklyAwards),...(memberStaffRole?[staffBadgeName(memberStaffRole)].filter(Boolean):[]),...(member.isDonator?['Donator']:[]),...(member.isVaPlus?['VA Plus']:[]),...(member.socialBadges||[]),...moderatorBadgesFor(member.name)];
    const games=(member.favoriteGames||[]).map(game=>'<span>'+esc(game)+'</span>').join('')||'<span>'+esc(member.game||'Multi-game')+'</span>';
    title.textContent=member.name;eye.textContent='PUBLIC PLAYER PROFILE';
    const avatarMarkup=member.avatar?'<img class="public-profile-avatar '+(member.equippedCosmetics?.frame==='crimson-frame'?'has-crimson-frame ':'')+(member.equippedCosmetics?.effect==='legendary-effect'?'has-legendary-effect':'')+'" src="'+esc(member.avatar)+'" alt="">':'<div class="avatar-xxl '+esc(member.color||'avatar-cyan')+(member.equippedCosmetics?.frame==='crimson-frame'?' has-crimson-frame':'')+(member.equippedCosmetics?.effect==='legendary-effect'?' has-legendary-effect':'')+'">'+esc(member.initial||member.name[0]||'P')+'</div>';
    const statusMarkup=member.online?'<i class="live-dot"></i> ONLINE NOW':'<i class="offline-dot"></i> OFFLINE';
    const badgeMarkup=badges.map((badge,index)=>'<span class="profile-achievement-chip badge-tone-'+(index%4)+(badge==='Donator'?' donor-achievement-chip':badge==='VA Plus'?' va-plus-achievement-chip':badge==='Twitch Supporter'||badge==='YouTube Supporter'?' social-supporter-achievement-chip':'')+'"><span>✦</span>'+esc(badge)+'</span>').join('')||'<p class="profile-empty-note">Player milestones will appear here.</p>';
    const orgCount=(member.factionMemberships||[]).length;
    const equippedCosmetics=rewardCatalog.filter(item=>!item.unlockOnly&&member.equippedCosmetics?.[item.kind]===item.id);
    const cosmeticTags=equippedCosmetics.map(item=>'<span>'+esc(item.icon)+' '+esc(item.name)+'</span>').join('');
    const equippedClasses=['has-crimson-frame','has-neon-banner','has-legendary-effect'].filter((className,index)=>[member.equippedCosmetics?.frame==='crimson-frame',member.equippedCosmetics?.banner==='neon-banner',member.equippedCosmetics?.effect==='legendary-effect'][index]).join(' ');
    body.innerHTML='<div class="public-profile-layout profile-v2"><section class="public-profile-hero '+equippedClasses+'"><div class="profile-hero-topline"><span class="profile-online-state">'+statusMarkup+'</span><span class="profile-hero-code">VOLKS ARCADE · PLAYER CARD</span></div><div class="profile-hero-main">'+avatarMarkup+'<div class="public-profile-identity"><span class="profile-identity-kicker">PLAYER PROFILE</span><h2>'+esc(member.name)+'</h2><p>'+esc(member.bio||'Arcade player.')+'</p><div class="profile-hero-tags"><span>'+esc(levelTitle(Number(member.level)||1))+'</span><span>'+orgCount+' ORGANIZATION'+(orgCount===1?'':'S')+'</span></div>'+(cosmeticTags?'<div class="profile-equipped-cosmetics"><small>EQUIPPED</small>'+cosmeticTags+'</div>':'')+'</div></div><div class="profile-hero-accent"></div></section><section class="profile-progress-card panel-card"><div class="profile-progress-heading"><span class="profile-level-number"><small>LEVEL</small><b>'+Number(member.level||1)+'</b></span><span class="profile-progress-title"><small>GLOBAL PROGRESSION</small><b>'+esc(levelTitle(Number(member.level)||1))+'</b><span>'+num(member.xp||0)+' lifetime XP</span></span><span class="profile-progress-next">'+num(Math.max(0,level.ceiling-(Number(member.xp)||0)))+' XP <small>TO LEVEL '+(Number(member.level||1)+1)+'</small></span></div><div class="xp-track"><i class="xp-fill-profile" style="width:'+percent+'%"></i></div><div class="xp-foot"><span>LEVEL '+Number(member.level||1)+'</span><span>'+percent+'% COMPLETE</span></div></section><div class="public-profile-columns"><main class="public-profile-main"><section class="profile-section-card panel-card"><div class="profile-section-heading"><span><small>PLAYER MILESTONES</small><b>Achievements</b></span><i>'+String(badges.length).padStart(2,'0')+' UNLOCKED</i></div><div class="profile-achievement-grid">'+badgeMarkup+'</div></section><section class="profile-section-card panel-card"><div class="profile-section-heading"><span><small>CREW &amp; COMMUNITY</small><b>Organizations</b></span><i>'+String(orgCount).padStart(2,'0')+' JOINED</i></div><div class="profile-org-list">'+(factions||'<div class="profile-empty-note">Independent player · no organization listed</div>')+'</div></section></main><aside class="public-profile-aside"><section class="profile-section-card panel-card"><div class="profile-section-heading"><span><small>FAVOURITE GAMES</small><b>What they play</b></span></div><div class="profile-game-list">'+games+'</div></section><section class="profile-privacy-card"><span class="profile-privacy-icon">◈</span><span><b>Public profile</b><small>Private wallet, purchases, email and account settings stay hidden.</small></span></section></aside></div><div class="modal-actions profile-v2-actions"><button type="button" class="button button-secondary" data-close-modal>CLOSE PROFILE</button><button type="button" class="button button-primary" data-profile-message="'+esc(member.id)+'">MESSAGE PLAYER ↗</button></div></div>';
    const profileHero=body.querySelector('.public-profile-hero'),profileBannerUrl=safeProfileBannerUrl(member.banner),profileBannerPosition=normalizedBannerPosition(member.bannerPosition);
    if(profileHero&&profileBannerUrl){const neon=member.equippedCosmetics?.banner==='neon-banner';const layers=[];const positions=[];if(neon){layers.push('radial-gradient(ellipse at 86% 10%,rgba(64,232,255,.52),transparent 35%)','radial-gradient(ellipse at 15% 100%,rgba(247,58,112,.35),transparent 40%)');positions.push('center','center');}layers.push('linear-gradient(100deg,rgba(8,10,15,.82),rgba(8,10,15,.48))',`url(${JSON.stringify(profileBannerUrl)})`);positions.push('center',`${profileBannerPosition.x}% ${profileBannerPosition.y}%`);profileHero.style.backgroundImage=layers.join(',');profileHero.style.backgroundPosition=positions.join(',');profileHero.style.backgroundSize='cover';profileHero.classList.add('has-custom-banner');}

    if(['Owner','Administrator'].includes(currentStaffRole())&&databaseMode&&member.id&&(String(member.id)!==String(data.currentUserId)||currentStaffRole()==='Owner')){
      body.insertAdjacentHTML('beforeend','<section class="profile-reward-tools panel-card"><span class="eyebrow">ADMIN PLAYER REWARDS</span><h3>Grant XP or VA Coins</h3><p>Rewards are recorded to the player wallet and staff audit log.</p><form class="admin-reward-form" data-admin-reward-form><label>XP<input name="xp" type="number" min="0" max="1000000" step="1" value="0"></label><label>VA COINS<input name="coins" type="number" min="0" max="1000000" step="1" value="0"></label><label class="admin-reward-reason">REASON<input name="reason" type="text" maxlength="240" required placeholder="Reason for this reward"></label><button type="submit" class="button button-primary">GRANT REWARD</button></form></section>');
      body.querySelector('[data-admin-reward-form]')?.addEventListener('submit',async event=>{
        event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type="submit"]'),xp=Number(form.elements.namedItem('xp').value),coins=Number(form.elements.namedItem('coins').value),reason=form.elements.namedItem('reason').value.trim();
        if(!Number.isInteger(xp)||!Number.isInteger(coins)||xp<0||coins<0||xp>1000000||coins>1000000||(!xp&&!coins)||reason.length<3){showToast('Enter at least one whole-number reward and a reason.');return;}
        button.disabled=true;
        try{const backend=await window.VABackendReady;await backend.adminGrantPlayerRewards(member.id,xp,coins,reason);if(String(member.id)===String(data.currentUserId)){const auth=await backend.currentUser();await hydrateBackendUser(backend,auth.user);await refreshMemberDirectory();}else{await refreshBackendAdminData();await refreshMemberDirectory();}openPublicMemberProfile(member.id);showToast('Reward granted to '+member.name+'.');}
        catch(error){button.disabled=false;showToast(error.message||'Player reward could not be granted.');}
      });
    }
    if(can(currentStaffRole(),'manageMembers')){
      const scopes=moderatorAssignmentsFor(data.profile.display).map(item=>item.scope);
      const broad=['Owner','Administrator'].includes(currentStaffRole());
      const allScopes=['website','platform-chat','discord','tiktok','twitch','kick','youtube','staff-notes','review-claims','review-premium','review-community','manage-factions','manage-moderators',...factionCatalog().map(f=>'faction:'+f.id)];
      const editableScopes=broad?allScopes:scopes;
      const currentScopes=moderatorAssignmentsFor(member.name).map(item=>item.scope),protectedTarget=['Owner','Administrator'].includes(staffRecord(member.name)?.role);
      const staffChoices=protectedTarget?'<small>Owner and administrator assignments are protected.</small>':editableScopes.map(scope=>'<label class="profile-admin-scope"><input type="checkbox" value="'+esc(scope)+'" '+(currentScopes.includes(scope)?'checked':'')+'><span>'+esc(moderatorScopeName(scope))+'</span></label>').join('');
      const factionIds=manageableFactionIds();
      const factionChoices=factionIds.map(id=>{const faction=factionCatalog().find(item=>item.id===id);return '<option value="'+esc(id)+'">'+esc(faction?.name||id)+'</option>';}).join('');
      const factionOptions=factionCatalog().filter(f=>factionIds.includes(f.id));
      const rankOptions=factionOptions[0]?.ranks.map((rank,index)=>'<option value="'+esc(factionRankKey(factionOptions[0].id,rank))+'">'+esc(rank)+'</option>').join('')||'';
      body.insertAdjacentHTML('beforeend','<section class="profile-staff-tools panel-card"><span class="eyebrow">STAFF CONTROLS · '+esc(currentStaffRole().toUpperCase())+'</span><h3>Manage '+esc(member.name)+'</h3><p>Only authorised staff can apply changes. Faction moderators can edit ranks only in their assigned faction; moderators can delegate only their own scopes.</p><div class="profile-staff-form"><b>Website moderator access</b><div class="profile-admin-scopes">'+(staffChoices||'<small>No assignable scopes for your staff account.</small>')+'</div><button type="button" class="button button-secondary" data-profile-save-mod="'+esc(member.id)+'" '+(!editableScopes.length||protectedTarget?'disabled':'')+'>SAVE MODERATOR ACCESS</button></div>'+(factionIds.length?'<div class="profile-staff-form"><b>Faction / guild membership</b><div class="profile-faction-admin-fields"><select data-profile-faction>'+factionChoices+'</select><select data-profile-rank>'+rankOptions+'</select><input type="text" data-profile-character maxlength="64" placeholder="In-game character name" value="'+esc(member.name)+'"></div><button type="button" class="button button-secondary" data-profile-save-faction="'+esc(member.id)+'">SAVE FACTION RANK</button></div>':'')+'</section>');
      const factionSelect=body.querySelector('[data-profile-faction]'),rankSelect=body.querySelector('[data-profile-rank]');
      factionSelect?.addEventListener('change',()=>{const faction=factionCatalog().find(item=>item.id===factionSelect.value);rankSelect.innerHTML=(faction?.ranks||[]).map(rank=>'<option value="'+esc(factionRankKey(factionSelect.value,rank))+'">'+esc(rank)+'</option>').join('');});
      body.querySelector('[data-profile-save-mod]')?.addEventListener('click',async event=>{
        const button=event.currentTarget,requested=[...body.querySelectorAll('.profile-admin-scopes input:checked')].map(input=>input.value);button.disabled=true;
        try{const backend=await window.VABackendReady;await backend.assignScopedModerator(member.id,requested);await refreshBackendAdminData();await refreshMemberDirectory();showToast('Moderator access updated for '+member.name+'.');openPublicMemberProfile(member.id);}
        catch(error){button.disabled=false;showToast(error.message||'Moderator access could not be changed.');}
      });
      body.querySelector('[data-profile-save-faction]')?.addEventListener('click',async event=>{
        const button=event.currentTarget,rankSelect=body.querySelector('[data-profile-rank]'),character=body.querySelector('[data-profile-character]')?.value.trim()||'';button.disabled=true;
        try{const backend=await window.VABackendReady;await backend.assignFactionMembership(member.id,body.querySelector('[data-profile-faction]').value,rankSelect.value,character);await refreshMemberDirectory();showToast(member.name+' faction rank updated.');openPublicMemberProfile(member.id);}
        catch(error){button.disabled=false;showToast(error.message||'Faction rank could not be changed.');}
      });
    }
    back.classList.add('open');back.setAttribute('aria-hidden','false');
    body.querySelector('[data-profile-message]')?.addEventListener('click',()=>{closeModal();route('platform');});
  }
  document.addEventListener('click',e=>{const target=e.target.closest('[data-view-profile]');if(target?.dataset.viewProfile)void openPublicMemberProfile(target.dataset.viewProfile);else{const named=e.target.closest('[data-view-profile-name]');if(named){const member=liveMemberDirectory.find(item=>item.name.toLowerCase()===named.dataset.viewProfileName.toLowerCase());if(member)void openPublicMemberProfile(member.id);else if(databaseMode&&data.currentUserId){void (async()=>{try{const backend=await window.VABackendReady,profile=await backend.publicMemberProfileByUsername(named.dataset.viewProfileName);if(profile?.user_id)await openPublicMemberProfile(profile.user_id);else showToast('This player’s profile is private or unavailable.');}catch(error){console.warn('Public player profile could not load:',error.message);showToast('This player’s profile is temporarily unavailable.');}})();}}}});
  function renderMembers(query='') {
    const selfFactionClaims=(data.factionClaims||[]).filter(claim=>claim.username?.toLowerCase()===data.profile.display.toLowerCase()&&claim.status==='approved');
    const selfFactionNames=[...new Set(selfFactionClaims.map(claim=>claim.factionName))];
    const selfMemberships=selfFactionClaims.map(claim=>({faction:claim.factionName,game:claim.game,rank:claim.claimedRank,isLeader:/leader|overlord|guildmaster|colonel|boss|underboss/i.test(claim.claimedRank||'')}));
    const selfCard={name:data.profile.display,initial:(data.profile.display[0]||'V').toUpperCase(),color:'avatar-volk',rank:levelTitle(progress().level),faction:selfFactionNames.join(' · ')||'Independent',factionMemberships:selfMemberships,level:progress().level,game:'Multi-game',bio:data.profile.bio||'Arcade player.',online:Boolean(data.profile.online),isDonator:hasApprovedDonation(data.profile.display)};
    const localRoster=[...(data.profile.public&&data.settings.profilePublic?[selfCard]:[]),...demoMembers.filter(m=>m.name.toLowerCase()!==data.profile.display.toLowerCase())].map(m=>({...m,...(data.memberOverrides[m.name]||{})}));
    const roster=databaseMode?liveMemberDirectory:localRoster;
    const search=String(query||'').trim().toLowerCase();
    let list=roster.filter(m=>!isMemberRestricted(m.name)&&!data.removedMembers.includes(m.name));
    if(memberDirectoryFilter==='online')list=list.filter(m=>m.online);
    if(memberDirectoryFilter==='orgs')list=list.filter(m=>(m.factionMemberships||[]).length>0||(m.faction&&m.faction!=='Independent'));
    if(search)list=list.filter(m=>`${m.name} ${m.faction} ${m.game} ${m.rank} ${(m.factionMemberships||[]).map(row=>`${row.faction} ${row.game} ${row.rank}`).join(' ')}`.toLowerCase().includes(search));
    list.sort((a,b)=>memberDirectorySort==='level'?(Number(b.level||0)-Number(a.level||0))||String(a.name).localeCompare(String(b.name)):memberDirectorySort==='name'?String(a.name).localeCompare(String(b.name),undefined,{sensitivity:'base'}):new Date(b.createdAt||0).getTime()-new Date(a.createdAt||0).getTime());
    const grid=document.getElementById('member-grid'),count=document.getElementById('member-result-count');
    if(count)count.textContent=databaseMode&&liveMemberDirectoryState==='loading'?'Loading players…':`${list.length} ${list.length===1?'player':'players'}${search?' found':''}`;
    if(databaseMode&&liveMemberDirectoryState==='loading')grid.innerHTML='<div class="empty-state">Loading player accounts…</div>';
    else if(databaseMode&&liveMemberDirectoryState==='error')grid.innerHTML='<div class="empty-state">Player accounts could not load. Please refresh and try again.</div>';
    else grid.innerHTML=list.length?list.map(m=>{
      const staff=staffRecord(m.name);
      const memberships=(m.factionMemberships||[]).filter(row=>row.faction&&row.faction!=='Independent');
      const earnedBadges=[...new Set([String(m.rank||levelTitle(Number(m.level)||1)),...(memberships.length?['Faction Member']:[]),...(memberships.some(row=>row.isLeader)?['Org Leader']:[]),...(staff?[staffBadgeName(staff.role)]:[]),...moderatorBadgesFor(m.name),...(m.isDonator?['Donator']:[]),...(m.isVaPlus?['VA Plus']:[]),...(m.socialBadges||[])].filter(Boolean))];
      const achievementChips=earnedBadges.slice(0,5).map(name=>`<span class="member-achievement-chip${name==='Donator'?' donor':name==='VA Plus'?' va-plus':''}"><i>✦</i>${esc(name)}</span>`).join('')+(earnedBadges.length>5?`<span class="member-achievement-chip more">+${earnedBadges.length-5}</span>`:'');
      const achievementMarkup=`<div class="member-achievement-preview"><div class="member-achievement-heading"><span class="eyebrow">ACHIEVEMENTS &amp; BADGES</span><small>${String(earnedBadges.length).padStart(2,'0')} UNLOCKED</small></div><div class="member-achievement-chips">${achievementChips||'<span class="member-achievement-chip">No badges yet</span>'}</div><small class="member-achievement-hint">Open profile for the full achievement list.</small></div>`;
      const orgMarkup=memberships.length?memberships.map(row=>`<span class="member-org-chip"><small>${esc(row.faction)}</small><b>${esc(row.rank||'Member')}${row.isLeader?' · LEADER':''}</b></span>`).join(''):`<span class="member-org-empty">${esc(m.faction||'Independent')}</span>`;
      const games=String(m.game||'Multi-game').split(' · ').filter(Boolean);
      const gameMarkup=games.slice(0,3).map(game=>`<span class="member-game-chip">${esc(game)}</span>`).join('')+(games.length>3?`<span class="member-game-chip more">+${games.length-3}</span>`:'');
      const equippedItems=rewardCatalog.filter(item=>!item.unlockOnly&&m.equippedCosmetics?.[item.kind]===item.id);
      const equippedMarkup=equippedItems.map(item=>`<span class="member-cosmetic-chip member-cosmetic-${esc(item.id)}" title="Equipped on this profile">${esc(item.icon)} ${esc(item.name)}</span>`).join('');
      const memberCosmeticClasses=[m.equippedCosmetics?.frame==='crimson-frame'?'has-crimson-frame':'',m.equippedCosmetics?.banner==='neon-banner'?'has-neon-banner':'',m.equippedCosmetics?.effect==='legendary-effect'?'has-legendary-effect':''].filter(Boolean).join(' ');
      return `<article class="member-card ${memberCosmeticClasses}"><div class="member-card-head"><button type="button" class="avatar profile-avatar-link ${esc(m.color||'avatar-cyan')}${m.equippedCosmetics?.frame==='crimson-frame'?' has-crimson-frame':''}${m.equippedCosmetics?.effect==='legendary-effect'?' has-legendary-effect':''}" data-view-profile="${esc(m.id||'')}" aria-label="View ${esc(m.name)} profile">${m.avatar?`<img src="${esc(m.avatar)}" alt="" loading="lazy">`:esc(m.initial||m.name[0]||'P')}</button><span class="member-card-name"><b><button type="button" class="profile-name-link" data-view-profile="${esc(m.id||'')}">${esc(m.name)}</button></b><small>LEVEL ${Number(m.level)||1} <span>·</span> ${esc(String(m.rank||'PLAYER'))}</small></span>${m.online?'<i class="member-online" title="Online"></i>':''}</div><p>${esc(m.bio||'Arcade player.')}</p>${achievementMarkup}${equippedMarkup?'<div class="member-equipped-cosmetics">'+equippedMarkup+'</div>':''}<div class="member-card-section"><span class="eyebrow">GAMES</span><div class="member-card-tags">${gameMarkup||'<span class="member-game-chip">Multi-game</span>'}</div></div><div class="member-card-section"><span class="eyebrow">ORGANIZATION & RANK</span><div class="member-org-list">${orgMarkup}</div></div><div class="member-card-foot"><span>${databaseMode?`JOINED ${esc(timeAgo(m.createdAt))}`:m.online?'ONLINE NOW':'RECENTLY ACTIVE'}</span><button class="text-link" data-chat-room="global">CHAT ↗</button></div></article>`;
    }).join(''):'<div class="empty-state">No players match those filters. Try another search or filter.</div>';
    const intro=document.querySelector('#page-members .page-intro .eyebrow');if(intro)intro.innerHTML=`<i></i> PLAYER NETWORK // ${databaseMode?liveMemberDirectory.length:'SAMPLE'} ${databaseMode?'PUBLIC ACCOUNTS':'DEMO'}`;
    const foot=document.querySelector('.members-foot span');if(foot)foot.textContent=databaseMode?`${liveMemberDirectory.length} PUBLIC PROFILES · PRIVATE WALLETS HIDDEN`:`SHOWING ${list.length} SAMPLE PROFILES`;
    document.querySelectorAll('[data-members-filter]').forEach(button=>button.classList.toggle('active',button.dataset.membersFilter===memberDirectoryFilter));
  }
  document.getElementById('member-search').addEventListener('input',e=>renderMembers(e.target.value));
  document.getElementById('member-sort').addEventListener('change',e=>{memberDirectorySort=e.target.value;renderMembers(document.getElementById('member-search').value)});
  document.querySelectorAll('[data-members-filter]').forEach(button=>button.addEventListener('click',()=>{memberDirectoryFilter=button.dataset.membersFilter;renderMembers(document.getElementById('member-search').value)}));
  document.getElementById('member-grid').addEventListener('click',e=>{if(e.target.closest('[data-chat-room]')){data.activeChatRoom='global';route('platform')}});
  function renderAdminFactions() {
    const host = document.getElementById('admin-faction-list');
    host.innerHTML = data.factions.length ? data.factions.map((f,i)=>`<div class="admin-faction-row"><span class="faction-crest">${esc(f.name[0] || 'F')}</span><span><b>${esc(f.name)}</b><small>${esc(f.game)} · ${esc(f.status)} · Leader: ${esc(f.leader)} · ${esc(f.ranks.join(' / '))}</small></span><button data-remove-faction="${i}">REMOVE</button></div>`).join('') : '<div class="empty-state">No custom factions in this local preview yet.</div>';
  }
  function renderAdminClaims() {
    const host = document.getElementById('admin-claims-list');
    if (!host) return;
    if (!databaseMode&&!can(staffRecord(data.profile.display)?.role, 'reviewClaims')) { host.innerHTML = '<div class="empty-state">This staff role cannot review faction claims.</div>'; return; }
    const pending = databaseMode ? (data.factionReviewQueue || []) : data.factionClaims.filter(claim => claim.status === 'pending');
    host.innerHTML = pending.length ? pending.map(claim => `<article class="claim-review-card"><div class="claim-review-main"><span class="eyebrow">${esc(claim.game)} · PENDING</span><b>${esc(claim.factionName)}</b><span>${esc(claim.characterName)} claims <strong>${esc(claim.claimedRank)}</strong></span><small>Check the character and rank in game before approving.</small></div><div class="claim-review-actions"><button class="button button-secondary" data-claim-decision="${esc(claim.claimId)}" data-decision="declined">DECLINE</button><button class="button button-primary" data-claim-decision="${esc(claim.claimId)}" data-decision="approved">APPROVE</button></div></article>`).join('') : '<div class="empty-state">No faction claims are waiting for review.</div>';
  }
  function renderPremiumAccess() {
    const form=document.getElementById('premium-application-form'),status=document.getElementById('premium-access-status'),chip=document.getElementById('premium-access-chip'),zone=document.getElementById('premium-member-zone');
    if(!form||!status||!chip||!zone)return;
    const accountApps=isNewPlayerPreview()?[]:(data.premiumApplications||[]).filter(item=>item.username.toLowerCase()===data.profile.display.toLowerCase()),now=Date.now(),activeSubscription=[...accountApps].reverse().find(item=>item.status==='approved'&&!isDonationApplication(item)&&(!item.expiresAt||new Date(item.expiresAt).getTime()>now)),pendingApplication=[...accountApps].reverse().find(item=>item.status==='pending'),application=activeSubscription||pendingApplication||accountApps.at(-1)||null;
    const approved=application?.status==='approved',pending=application?.status==='pending',tier=supporterTier(data.profile.display),tierProgress=supporterProgress(data.profile.display),subscription=Boolean(activeSubscription),trialActive=!databaseMode&&Boolean(data.premiumTrial.used&&new Date(data.premiumTrial.expiresAt).getTime()>now),trialExpired=!databaseMode&&Boolean(data.premiumTrial.used&&!trialActive),premiumActive=subscription||trialActive,expired=approved&&!isDonationApplication(application)&&application.expiresAt&&new Date(application.expiresAt).getTime()<=now;
    const currentLabel=document.getElementById('va-plus-current-tier'),nextTitle=document.getElementById('va-plus-next-title'),progressCopy=document.getElementById('va-plus-progress-copy'),progressAmount=document.getElementById('va-plus-progress-amount'),progressPercent=document.getElementById('va-plus-progress-percent'),progressFill=document.getElementById('va-plus-progress-fill'),progressTrack=document.querySelector('.va-plus-progress-track'),progressKicker=document.getElementById('va-plus-progress-kicker'),progressReward=document.getElementById('va-plus-next-reward'),progressFoot=document.getElementById('va-plus-progress-foot'),nextTier=vaPlusTiers[tierProgress.level]||null,currentTier=vaPlusTiers[tierProgress.level-1]||null;
     if(currentLabel)currentLabel.textContent=currentTier?currentTier.name:'NOT YET UNLOCKED';
     if(nextTitle)nextTitle.textContent=nextTier?'Tier '+nextTier.level+' · '+nextTier.name:'All five tiers unlocked';
     if(progressCopy)progressCopy.textContent=nextTier?(tierProgress.level===0?'Any verified donation or active VA Plus subscription unlocks Tier 1.':'£'+tierProgress.remaining.toFixed(2)+' more in verified lifetime donations to unlock Tier '+nextTier.level+'.'):'You have reached the top tier. Thank you for backing the arcade.';
     if(progressAmount)progressAmount.textContent=nextTier?(tierProgress.level===0?'£0.00 · Tier 1 unlocks with verified support':'£'+tierProgress.total.toFixed(2)+' of £'+tierProgress.nextThreshold.toFixed(2)+' toward Tier '+nextTier.level):'ALL TIERS UNLOCKED';
     if(progressPercent)progressPercent.textContent=Math.round(tierProgress.progress)+'%';
     if(progressFill)progressFill.style.width=tierProgress.progress+'%';
     if(progressTrack)progressTrack.setAttribute('aria-valuenow',String(Math.round(tierProgress.progress)));
     if(progressKicker)progressKicker.textContent=nextTier?'YOUR NEXT UNLOCK':'MAX TIER REACHED';
     if(progressReward)progressReward.innerHTML=nextTier?'<b>+'+nextTier.coins.toLocaleString('en-GB')+'</b><span>VA COINS</span><b>+'+nextTier.xp.toLocaleString('en-GB')+'</b><span>XP</span>':'<b>✓</b><span>ALL REWARDS CLAIMED</span>';
     if(progressFoot)progressFoot.textContent=nextTier?(tierProgress.level===0?'Tier 1 is permanent once verified. Donations count toward higher tiers.':'Tier bonuses are one-time rewards, credited after staff approval.'):'No more tiers to unlock.';
     document.querySelectorAll('[data-va-tier-card]').forEach(card=>{const n=Number(card.dataset.vaTierCard);card.classList.toggle('is-unlocked',n<=tierProgress.level);card.classList.toggle('is-next',n===tierProgress.level+1);const state=card.querySelector('.va-plus-tier-state');if(state){state.dataset.defaultLabel ||= state.textContent;state.textContent=n<=tierProgress.level?'UNLOCKED':n===tierProgress.level+1?'NEXT UP':state.dataset.defaultLabel;}});
     const type=form.querySelector('[name="type"]');if(type&&!type.dataset.optionsReady){type.innerHTML='<option value="Basic Member subscription">VA Plus subscription · £3.99/month · permanent Tier 1</option><option value="One-time donation">One-time donation · lifetime tier progress</option>';type.dataset.optionsReady='true';}
    const platformInput=form.querySelector('[name="platform"]');if(platformInput?.tagName==='INPUT'){platformInput.closest('label').innerHTML='<span>WHERE DO YOU SUBSCRIBE OR SUPPORT?</span><select name="platform"><option value="PayPal website subscription">PayPal website subscription</option><option value="Twitch">Twitch</option><option value="Kick">Kick</option><option value="YouTube Membership">YouTube membership</option><option value="One-time donation">One-time donation</option><option value="Other">Other platform</option></select><input class="field-input other-support-platform" name="otherPlatform" maxlength="40" placeholder="Enter platform name" hidden>' ;}
    const platformSelect=form.querySelector('[name="platform"]'),otherPlatform=form.querySelector('[name="otherPlatform"]');if(platformSelect&&otherPlatform&&!platformSelect.dataset.bound){platformSelect.dataset.bound='true';platformSelect.addEventListener('change',()=>{otherPlatform.hidden=platformSelect.value!=='Other';otherPlatform.required=platformSelect.value==='Other';});}
    if(type&&!form.querySelector('[name="amount"]'))type.closest('label')?.insertAdjacentHTML('afterend','<label class="support-extra-field">Donation amount (GBP)<input name="amount" type="number" min="0.01" step="0.01" placeholder="Amount in GBP"></label><label class="support-extra-field">Paid period for staff to verify<select name="durationMonths"><option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option></select></label>');
    const amount=form.querySelector('[name="amount"]')?.closest('label'),duration=form.querySelector('[name="durationMonths"]')?.closest('label');const refresh=()=>{const donation=type?.value==='One-time donation';if(amount){amount.hidden=!donation;amount.querySelector('input').required=donation;}if(duration)duration.hidden=donation;};if(type&&!type.dataset.fieldsReady){type.addEventListener('change',refresh);type.dataset.fieldsReady='true';}refresh();
    let trialPanel=document.getElementById('premium-trial-panel');if(!trialPanel){trialPanel=document.createElement('article');trialPanel.id='premium-trial-panel';trialPanel.className='panel-card premium-trial-panel';trialPanel.innerHTML='<div><span class="eyebrow">ONE-TIME TRIAL</span><h3>Try Premium for 7 days</h3><p>Use 500 VA Coins once. When the trial ends, choose one of the paid memberships below to keep access.</p><small id="premium-trial-state"></small></div><button type="button" class="button button-primary" id="premium-trial-button">START 7-DAY TRIAL · 500 VA COINS</button>';document.getElementById('premium-access-panel')?.before(trialPanel);trialPanel.querySelector('#premium-trial-button').addEventListener('click',()=>{if(data.premiumTrial.used){showToast('The one-time Premium trial has already been used. Choose a paid membership below.');return;}if(data.wallet<500){showToast(`You need ${num(500-data.wallet)} more VA Coins for the trial.`);return;}data.wallet-=500;data.premiumTrial={used:true,expiresAt:new Date(Date.now()+7*24*60*60*1000).toISOString()};persist();update();showToast('Your one-time 7-day Premium trial is active.');});}
    const trialState=trialPanel.querySelector('#premium-trial-state'),trialButton=trialPanel.querySelector('#premium-trial-button');trialPanel.hidden=databaseMode;trialState.textContent=trialActive?`TRIAL ACTIVE · ENDS ${new Date(data.premiumTrial.expiresAt).toLocaleDateString('en-GB')}`:trialExpired?'TRIAL USED · CHOOSE A PAID MEMBERSHIP BELOW':subscription?'PAID PREMIUM ACTIVE':'ONE USE PER ACCOUNT · 500 VA COINS';trialButton.disabled=data.premiumTrial.used||subscription||pending;trialButton.textContent=data.premiumTrial.used?'TRIAL ALREADY USED':subscription?'PREMIUM ACTIVE':'START 7-DAY TRIAL · 500 VA COINS';
    clearTimeout(premiumTrialTimer);if(trialActive)premiumTrialTimer=setTimeout(renderPremiumAccess,Math.max(0,new Date(data.premiumTrial.expiresAt).getTime()-Date.now()+50));
    form.hidden=premiumActive||pending;zone.hidden=!premiumActive;
    chip.textContent=subscription?'SUBSCRIPTION ACTIVE':trialActive?'7-DAY TRIAL ACTIVE':pending?'IN REVIEW':tier?'DONOR TIER':expired||trialExpired?'ACCESS ENDED':'NOT VERIFIED';chip.classList.toggle('approved',premiumActive||Boolean(tier));const heroState=document.querySelector('#page-premium .premium-status');if(heroState){heroState.querySelector('b').textContent=premiumActive?'ACCESS ACTIVE':pending?'REQUEST IN REVIEW':tier?'SUPPORTER TIER':'MEMBERSHIPS IN DEVELOPMENT';heroState.querySelector('small').textContent=subscription?'YOUR PAID MEMBERSHIP IS VERIFIED':trialActive?'YOUR 7-DAY TRIAL IS ACTIVE':tier?'LIFETIME DONOR STATUS VERIFIED':'PAID CHECKOUT IS CURRENTLY PAUSED';heroState.classList.toggle('is-active',premiumActive||Boolean(tier));}
    const expiry=application?.expiresAt?new Date(application.expiresAt).toLocaleDateString('en-GB'):'';
    zone.querySelector('h3').textContent=trialActive?'Your 7-day trial is live.':'Welcome to Premium.';zone.querySelector('p').textContent=trialActive?'Your one-time VA Coin trial is active. Paid memberships are available below when it ends.':'Your paid membership is verified. Premium access remains active for its approved term.';
    status.innerHTML=subscription?`<b>${esc(application.type)} is active through ${esc(expiry)}.</b><small>Verified by ${esc(application.reviewedBy||'staff')}.</small>`:trialActive?`<b>Your 7-day Premium trial is active through ${new Date(data.premiumTrial.expiresAt).toLocaleDateString('en-GB')}.</b><small>When it expires, choose a paid membership below to continue.</small>`:pending?`<b>Your ${esc(application.type)} request is waiting for review.</b><small>Submitted reference: ${esc(application.reference)}</small>`:trialExpired?'<b>Your one-time Premium trial has ended.</b><small>Choose a paid membership below to restore Premium access.</small>':tier?`<b>${esc(tier)} is yours permanently.</b><small>Verified lifetime donations total £${tierProgress.total.toFixed(2)}. Donations unlock every tier above Tier 1.${expired?' Your paid membership period has ended, but Tier 1 stays unlocked.':''}</small>`:expired?'<b>Your paid period has ended.</b><small>Choose a paid membership below to restore Premium access.</small>':application?.status==='declined'?`<b>Your last request was declined.</b><small>You can update the reference and send a new request.</small>`:'<b>No supporter status is linked to this profile yet.</b><small>One-time donations add to a lifetime tier. An approved website membership unlocks Premium for its paid period. Twitch, Kick and YouTube support requests are manually checked by staff.</small>';
  }
  function renderSupportOptions(){
    const page=document.getElementById('page-premium'),intro=page?.querySelector('.page-intro'),ladder=page?.querySelector('.va-plus-ladder');if(!page||!intro)return;
    let panel=document.getElementById('support-volks-panel');if(!panel){panel=document.createElement('article');panel.id='support-volks-panel';panel.className='support-volks-panel panel-card';}
    (ladder||intro).after(panel);
    const links=data.supportLinks||{},isStaff=can(staffRecord(data.profile.display)?.role,'editContent'),subscriptionsEnabled=Boolean(window.VOLKS_ARCADE_BACKEND?.subscriptionsEnabled),safeLink=value=>{try{const url=new URL(String(value||''));return url.protocol==='https:'?url.href:'';}catch{return '';}},
      donation=safeLink(links.paypal),checkoutMessage=subscriptionsEnabled?'Your Basic Member subscription permanently unlocks Tier 1. Higher tiers are earned through cumulative donations.':'Membership checkout is being prepared. Tier 1 stays permanent; donations build lifetime progress.';
    panel.innerHTML='<div class="support-panel-heading"><div><span class="eyebrow">BACK VA PLUS</span><h2>Choose your<br><em>starting point.</em></h2></div><p>Everything in the arcade stays open. Choose the permanent Tier 1 membership or give once to grow your lifetime tier.</p></div><div class="support-checkout-state '+(subscriptionsEnabled?'available':'')+'"><span>'+(subscriptionsEnabled?'✓':'◇')+'</span><div><b>'+(subscriptionsEnabled?'VA Plus membership available':'Membership checkout is being prepared')+'</b><small>'+esc(checkoutMessage)+'</small></div></div><div class="support-path-grid support-path-grid-compact"><article class="support-donation-card"><span class="support-path-icon">✦</span><span class="eyebrow">ONE-TIME · LIFETIME PROGRESS</span><h3>Donate once</h3><p>Every verified gift adds to your cumulative GBP total and can unlock a higher tier.</p><a class="button '+(donation?'button-primary':'button-secondary support-disabled')+'" '+(donation?'href="'+esc(donation)+'" target="_blank" rel="noopener noreferrer"':'aria-disabled="true"')+'>'+(donation?'Make a donation':'PayPal link needed')+' ↗</a></article><article class="support-plan-card support-base-tier '+(subscriptionsEnabled?'available':'')+'"><span class="eyebrow">SUBSCRIBE · PERMANENT TIER 1</span><h3><strong>£3.99</strong><small>/ month</small></h3><p>Basic Member subscription · Tier 1 is yours permanently after verification.</p><span class="support-plan-state">'+(subscriptionsEnabled?'AVAILABLE':'COMING SOON')+'</span><div id="paypal-button-container-P-3SK543881R4736947NK4ZVWA"></div></article></div>'+(isStaff?'<details class="support-link-editor"><summary>Set PayPal donation link</summary><form id="support-links-form"><label>PayPal donation link<input class="field-input" type="url" name="paypal" placeholder="https://paypal.me/…" value="'+esc(links.paypal||'')+'"></label><button class="button button-primary" type="submit">Save support links</button></form></details>':'');
    const linkForm=document.getElementById('support-links-form');if(linkForm&&!linkForm.dataset.bound){linkForm.dataset.bound='true';linkForm.addEventListener('submit',e=>{e.preventDefault();if(!can(staffRecord(data.profile.display)?.role,'editContent'))return;const fd=new FormData(linkForm);data.supportLinks={...data.supportLinks,paypal:String(fd.get('paypal')||'').trim()};persist();renderSupportOptions();showToast('PayPal donation link saved.');});}
  }
  let vaPlusCheckoutLoading=false;
  async function renderPremiumTierCheckout(){
    const mount=document.getElementById('va-plus-checkout-mount'),status=document.getElementById('va-plus-checkout-status');
    if(!mount||!status||vaPlusCheckoutLoading)return;
    if(!databaseMode||!data.currentUserId){mount.innerHTML='<button type="button" class="button button-secondary" disabled>SIGN IN TO UNLOCK TIERS</button>';status.textContent='Sign in first so the verified payment is credited to your player account.';return;}
    const progress=supporterProgress(data.profile.display),targetTier=progress.level+1;
    if(targetTier>5){mount.innerHTML='<span class="va-plus-checkout-complete">ALL TIERS UNLOCKED ✓</span>';status.textContent='You have reached the top VA Plus tier.';return;}
    const target=vaPlusTiers[targetTier-1],amountPence=targetTier===1?100:Math.max(1,Math.round((target.threshold-progress.total)*100));
    try{
      const backend=await window.VABackendReady,setup=await backend.coinCheckoutStatus();
      if(!setup?.ready||!setup.clientId){
        mount.innerHTML='<button type="button" class="button button-secondary" disabled>PAYPAL SETUP REQUIRED</button>';
        status.textContent='Automatic tier upgrades need verified PayPal Live credentials and the matching merchant ID.';
        return;
      }
      if(String(setup.mode||'').toLowerCase()!=='live'){
        mount.innerHTML='<button type="button" class="button button-secondary" disabled>LIVE CHECKOUT NOT READY</button>';
        status.textContent='PayPal is in Sandbox mode. Test payments cannot unlock production VA Plus tiers.';
        return;
      }
      const amount='£'+(amountPence/100).toFixed(2);
      status.textContent='Pay '+amount+' once through secure PayPal checkout. Tier '+targetTier+' and its rewards unlock after payment is confirmed.';
      if(mount.dataset.renderedTier===String(targetTier))return;
      vaPlusCheckoutLoading=true;
      const paypal=await loadPaypalCoinSdk(setup.clientId,setup.mode);
      mount.innerHTML='';
      await paypal.Buttons({
        style:{shape:'pill',color:targetTier===5?'gold':'silver',layout:'horizontal',label:'pay'},
        createOrder:async()=>{const order=await backend.createVaPlusOrder(targetTier);return order.orderId;},
        onApprove:async details=>{
          status.textContent='Payment approved. Confirming it securely with PayPal…';
          try{
            const result=await backend.captureVaPlusOrder(details.orderID);
            const auth=await backend.currentUser();
            if(auth?.user)await hydrateBackendUser(backend,auth.user);
            update();renderPremiumAccess();renderSupportOptions();
            status.textContent='Tier '+result.tier+' unlocked · +'+Number(result.coinsAwarded||0).toLocaleString('en-GB')+' VA Coins · +'+Number(result.xpAwarded||0).toLocaleString('en-GB')+' XP.';
            showToast('VA Plus Tier '+result.tier+' unlocked. Your Coins and XP have been added.');
            mount.dataset.renderedTier='';
            mount.innerHTML='<button type="button" class="button button-secondary" disabled>LOADING NEXT TIER…</button>';
            setTimeout(()=>void renderPremiumTierCheckout(),250);
          }catch(error){
            status.textContent='PayPal approved the payment, but account crediting needs a retry. Use the button again or contact support with order '+details.orderID+'.';
            mount.innerHTML='<button type="button" class="button button-secondary" id="va-plus-retry-credit">RETRY SECURE CREDITING</button>';
            mount.querySelector('#va-plus-retry-credit')?.addEventListener('click',async()=>{
              const retry=mount.querySelector('button');retry.disabled=true;retry.textContent='VERIFYING…';
              try{
                const result=await backend.captureVaPlusOrder(details.orderID);
                const auth=await backend.currentUser();if(auth?.user)await hydrateBackendUser(backend,auth.user);
                update();renderPremiumAccess();renderSupportOptions();
                status.textContent='Tier '+result.tier+' unlocked · +'+Number(result.coinsAwarded||0).toLocaleString('en-GB')+' VA Coins · +'+Number(result.xpAwarded||0).toLocaleString('en-GB')+' XP.';
                showToast('VA Plus payment verified and rewards credited.');
                mount.dataset.renderedTier='';setTimeout(()=>void renderPremiumTierCheckout(),250);
              }catch(retryError){status.textContent=retryError.message||'Payment confirmation is still pending. Please try again shortly.';retry.disabled=false;retry.textContent='RETRY SECURE CREDITING';}
            });
          }
        },
        onCancel:()=>{status.textContent='Checkout cancelled. No tier was unlocked.';},
        onError:error=>{status.textContent=error?.message||'PayPal could not complete checkout. No tier was unlocked.';}
      }).render('#va-plus-checkout-mount');
      mount.dataset.renderedTier=String(targetTier);
    }catch(error){
      mount.innerHTML='<button type="button" class="button button-secondary" disabled>CHECKOUT UNAVAILABLE</button>';
      status.textContent=error?.message||'PayPal checkout is unavailable. No payment was taken.';
      console.warn('VA Plus checkout setup unavailable:',error?.message||'unknown');
    }finally{vaPlusCheckoutLoading=false;}
  }

  function renderPaypalSubscription(){
    const subscriptionMounts=['paypal-button-container-P-3SK543881R4736947NK4ZVWA','paypal-button-container-P-4XD99908TS269545ANK42DQY','paypal-button-container-P-79H73289EJ385590PNK42FYY','paypal-button-container-P-7FH90619U5015135RNK42IPA'];
    if(!window.VOLKS_ARCADE_BACKEND?.subscriptionsEnabled)return;
    const subscriptions=[
      {containerId:'paypal-button-container-P-3SK543881R4736947NK4ZVWA',planId:'P-3SK543881R4736947NK4ZVWA',type:'Basic Member subscription',color:'black'},
      {containerId:'paypal-button-container-P-4XD99908TS269545ANK42DQY',planId:'P-4XD99908TS269545ANK42DQY',type:'Elite Member subscription',color:'silver'},
      {containerId:'paypal-button-container-P-79H73289EJ385590PNK42FYY',planId:'P-79H73289EJ385590PNK42FYY',type:'Premium Member subscription',color:'silver',layout:'horizontal'},
      {containerId:'paypal-button-container-P-7FH90619U5015135RNK42IPA',planId:'P-7FH90619U5015135RNK42IPA',type:'VolksArcade Legacy Member subscription',color:'gold',durationMonths:12}
    ];
    const render=()=>subscriptions.forEach(plan=>{
      const mount=document.getElementById(plan.containerId);
      if(!mount||!window.paypal?.Buttons||mount.dataset.rendering)return;
      mount.dataset.rendering='true';
      window.paypal.Buttons({
        style:{shape:'pill',color:plan.color,layout:plan.layout||'vertical',label:'subscribe'},
        createSubscription:(_data,actions)=>actions.subscription.create({plan_id:plan.planId}),
        onApprove:approval=>{
          const form=document.getElementById('premium-application-form');
          if(form){
            const type=form.querySelector('[name="type"]');
            type.value=plan.type;
            type.dispatchEvent(new Event('change',{bubbles:true}));
            form.querySelector('[name="durationMonths"]').value=String(plan.durationMonths||1);
            form.querySelector('[name="platform"]').value='PayPal website subscription';
            form.querySelector('[name="reference"]').value=approval.subscriptionID||'';
            form.hidden=false;
            form.scrollIntoView({behavior:'smooth',block:'center'});
          }
          showToast(`PayPal checkout complete. Confirm the ${plan.type} request below for staff review.`);
        },
        onError:()=>showToast('PayPal could not complete checkout. Please try again.')
      }).render(`#${plan.containerId}`).catch(()=>{mount.dataset.rendering='';showToast('PayPal checkout could not load.');});
    });
    if(window.paypal?.Buttons){render();return;}
    let sdk=document.getElementById('paypal-subscription-sdk');
    if(!sdk){
      sdk=document.createElement('script');sdk.id='paypal-subscription-sdk';
      sdk.src='https://www.paypal.com/sdk/js?client-id=BAAnMObByCW8iPkLgUABNfZvypxmjbV-F0sgTGh1F5WxMKicW-TeS3YaHy0QJA9utNEXtj-NXI7nVt9wI0&vault=true&intent=subscription';
      sdk.async=true;sdk.dataset.sdkIntegrationSource='button-factory';
      sdk.addEventListener('load',()=>{sdk.dataset.ready='true';render();},{once:true});
      sdk.addEventListener('error',()=>showToast('PayPal checkout could not load.'),{once:true});
      document.head.append(sdk);
    }else if(sdk.dataset.ready==='true')render();
    else if(!sdk.dataset.listenerAttached){sdk.dataset.listenerAttached='true';sdk.addEventListener('load',()=>{sdk.dataset.ready='true';render();},{once:true});}
  }  function renderPremiumClaims() {
    const host=document.getElementById('premium-claims-list');if(!host)return;
    if(!databaseMode&&!can(staffRecord(data.profile.display)?.role,'reviewPremium')){host.innerHTML='<div class="empty-state">This staff role cannot review VA Plus requests.</div>';return}
    const pending=databaseMode?(data.premiumReviewQueue||[]):data.premiumApplications.filter(item=>item.status==='pending');
    host.innerHTML=pending.length?pending.map(item=>'<article class="claim-review-card"><div class="claim-review-main"><span class="eyebrow">'+esc(item.type)+' · PENDING</span><b>'+esc(item.username)+'</b><span>'+esc(item.platform)+' · '+esc(item.reference)+'</span>'+(isDonationApplication(item)?'<small>Reported gift: £'+esc(Number(item.amountGbp??item.amount)||0)+' · confirm the receipt before counting it toward lifetime tiers.</small><label class="premium-verify-amount">VERIFIED AMOUNT (GBP)<input type="number" min="0.01" step="0.01" value="'+esc(Number(item.amountGbp??item.amount)||'')+'" data-premium-amount aria-label="Verified donation amount in pounds"></label>':'<small>Paid term claimed: '+num(item.durationMonths||1)+' month(s). Approval permanently unlocks VA Plus Tier 1.</small>')+(item.accessCode?'<small class="code-provided-tag">ACCESS CODE: '+esc(item.accessCode)+'</small>':item.codeProvided?'<small class="code-provided-tag">ACCESS CODE SUPPLIED · VALUE NOT AVAILABLE</small>':'')+'<small>Check the payment or membership status before approval.</small></div><div class="claim-review-actions"><button class="button button-secondary" data-premium-decision="'+esc(item.id)+'" data-decision="declined">DECLINE</button><button class="button button-primary" data-premium-decision="'+esc(item.id)+'" data-decision="approved">APPROVE</button></div></article>').join(''):'<div class="empty-state">No VA Plus support requests are waiting.</div>';
  }
  function renderProfileFactions() {
    const host = document.getElementById('profile-faction-list');
    if (!host) return;
    const latestByFaction = new Map();
    data.factionClaims.forEach(claim => latestByFaction.set(claim.factionId, claim));
    const claims = [...latestByFaction.values()].filter(claim => claim.status !== 'declined');
    host.innerHTML = claims.length ? claims.map(claim => `<div class="profile-faction-row"><span class="faction-crest">${esc((claim.factionName || 'F')[0])}</span><span><b>${esc(claim.factionName)}</b><small>${esc(claim.claimedRank)} · ${esc(claim.characterName)}</small></span><i class="claim-status ${claim.status}">${claim.status === 'approved' ? (claim.reviewedBy === 'EmperorVolkorian' ? 'OWNER CONFIRMED' : 'VERIFIED') : 'PENDING'}</i></div>`).join('') : '<div class="empty-state">No faction claims yet.</div>';
  }
  function renderAdminStaff() {
    const host = document.getElementById('staff-list'); if (!host) return;
    const mayManage=can(staffRecord(data.profile.display)?.role,'manageStaff');
    host.innerHTML = data.staffAccess.map(person => person.role === 'Owner'
      ? `<div class="admin-staff-row"><span><b>${esc(person.username)}</b><small>ACCOUNT · ${esc(person.gameHandle || 'Game handle not set')} · BADGE · Founder</small><small>GAME RANKS · ${esc(factionRankSummary(person.username))}</small></span><strong>ACCESS ROLE ID · VA-OWNER · ALL SITE AREAS</strong><i>PROTECTED</i></div>`
      : `<div class="admin-staff-row"><span><b>${esc(person.username)}</b><small>ACCOUNT · ${esc(person.gameHandle || 'Game handle not set')} · BADGE · ${esc(staffBadgeName(person.role))}</small><small>GAME RANKS · ${esc(factionRankSummary(person.username))}</small></span>${mayManage?`<select aria-label="Role for ${esc(person.username)}" data-staff-role="${esc(person.id)}"><option ${person.role === 'Administrator' ? 'selected' : ''}>Administrator</option><option ${person.role === 'Moderator' ? 'selected' : ''}>Moderator</option><option ${person.role === 'Content Manager' ? 'selected' : ''}>Content Manager</option></select><button class="text-link" data-save-staff="${esc(person.id)}">SAVE</button><button class="text-link danger-link" data-remove-staff="${esc(person.id)}">REMOVE</button>`:`<strong>ACCESS ROLE ID · ${esc(staffRoleCode(person.role))}</strong>`}</div>`).join('') || '<div class="empty-state">No staff accounts are assigned.</div>';
  }
  function moderatorScopeName(scope){if(scope==='website')return 'Volks Arcade Website';if(scope==='platform-chat')return 'Platform Chat';if(['discord','tiktok','twitch','kick','youtube'].includes(scope))return ({discord:'Discord',tiktok:'TikTok',twitch:'Twitch',kick:'Kick',youtube:'YouTube'})[scope];const id=scope.startsWith('faction:')?scope.slice(8):'';return factionCatalog().find(f=>f.id===id)?.name||'Other faction';}
  function renderAdminModerators(){
    if(!can(staffRecord(data.profile.display)?.role,'manageModerators'))return;
    const mods=document.getElementById('admin-moderator-list'),apps=document.getElementById('admin-moderator-applications');if(!mods||!apps)return;
    const scopeHost=document.getElementById('moderator-scope-options');if(scopeHost){const choices=[['staff-notes','Staff handover notes'],['website','Website'],['platform-chat','Platform Chat'],['discord','Discord'],['tiktok','TikTok'],['twitch','Twitch'],['kick','Kick'],['youtube','YouTube'],...factionCatalog().map(f=>[`faction:${f.id}`,f.name])];scopeHost.innerHTML=`<span class="scope-label">AREAS</span>${choices.map(([value,label])=>`<label><input type="checkbox" name="modAssignScopes" value="${esc(value)}"><span>${esc(label)}</span></label>`).join('')}`;}
    const scopeOrder=['website','platform-chat','discord','tiktok','twitch','kick','youtube',...factionCatalog().map(f=>`faction:${f.id}`)];
    const platformScopes=scopeOrder.filter(scope=>!scope.startsWith('faction:')),factionScopes=scopeOrder.filter(scope=>scope.startsWith('faction:'));const groupMarkup=(scopes,title)=>`<section class="moderator-category"><h3>${title}</h3>${scopes.map(scope=>{const assigned=data.moderatorAssignments.filter(item=>item.scope===scope);return `<section class="moderator-scope-group"><h4>${esc(moderatorScopeName(scope))}<small>${assigned.length} assigned · ROLE ID VA-MOD-${esc(scope.toUpperCase().replace(/[^A-Z0-9]+/g,'-'))}</small></h4>${assigned.length?assigned.map(person=>`<div class="admin-staff-row"><span><b>${esc(person.username)}</b><small>ROLE · Moderator · GAME RANKS · ${esc(factionRankSummary(person.username))}</small><small>ACCESS SCOPE · ${esc(moderatorScopeName(scope))} · ASSIGNED BY ${esc(person.assignedBy||'admin')}</small></span><button class="text-link danger-link" data-remove-mod-assignment="${esc(person.id)}">REMOVE</button></div>`).join(''):'<p class="scope-empty">No moderators assigned yet.</p>'}</section>`;}).join('')}</section>`;mods.innerHTML=groupMarkup(platformScopes,'PLATFORM MODERATORS')+groupMarkup(factionScopes,'FACTION & GUILD MODERATORS');
    const pending=(data.moderatorApplications||[]).filter(item=>['pending','partial'].includes(item.status));
    apps.innerHTML=pending.length?pending.map(item=>`<article class="claim-review-card moderator-application-card"><div class="claim-review-main"><span class="eyebrow">MODERATOR APPLICATION · ${esc(item.username)}</span><b>Review each requested area separately</b><div class="moderator-application-scopes">${item.scopes.map(scope=>{const decision=item.decisions?.[scope]||'pending';return `<div class="moderator-application-scope"><span>${esc(moderatorScopeName(scope))}<small>${decision==='pending'?'WAITING':decision.toUpperCase()}</small></span>${decision==='pending'?`<button class="button button-secondary" data-moderator-scope-decision="${esc(item.id)}" data-scope="${esc(scope)}" data-decision="declined">DENY</button><button class="button button-primary" data-moderator-scope-decision="${esc(item.id)}" data-scope="${esc(scope)}" data-decision="approved">APPROVE</button>`:''}</div>`}).join('')}</div></div></article>`).join(''):'<div class="empty-state">No moderator applications are waiting.</div>';
  }
  function renderAdminNotes(){const host=document.getElementById('staff-notes-list');if(!host)return;if(!can(staffRecord(data.profile.display)?.role|| (moderatorAssignmentsFor(data.profile.display).length?'Moderator':''),'staffNotes')){host.innerHTML='<div class="empty-state">Staff notes are for assigned moderators and admins.</div>';return;}const notes=[...(data.staffNotes||[])].reverse();host.innerHTML=notes.length?notes.map(note=>`<article class="staff-note-item ${note.status==='done'?'done':note.status==='progress'?'progress':''}" data-status="${esc(note.status||'blank')}"><span class="note-status-icon">${note.status==='done'?'✓':note.status==='progress'?'◷':'○'}</span><span class="staff-note-text">${esc(note.text)}</span><small>Added by ${esc(note.createdBy)}</small><label class="note-done-toggle"><input type="checkbox" data-note-done="${esc(note.id)}" ${note.status==='done'?'checked':''}><span>DONE</span></label><select data-note-status="${esc(note.id)}" aria-label="Note progress"><option value="blank" ${(!note.status||note.status==='blank'||note.status==='done')?'selected':''}>BLANK</option><option value="progress" ${note.status==='progress'?'selected':''}>IN PROGRESS</option></select><button type="button" data-note-delete="${esc(note.id)}" aria-label="Delete note">DELETE</button></article>`).join(''):'<div class="empty-state">No staff notes yet. Add an issue, reminder or handover above.</div>';}
  function renderCommunityXpClaims(){const host=document.getElementById('community-xp-claims');if(!host)return;if(!can(currentStaffRole(),'reviewCommunity')){host.innerHTML='<div class="empty-state">Community XP claims are outside your review access.</div>';return;}const pending=databaseMode?(data.pendingCommunityXpClaims||[]):(data.communityClaims||[]).filter(item=>item.status==='pending'),missions=communityMissionCatalog();host.innerHTML=pending.length?pending.map(item=>{const mission=missions.find(row=>row.id===item.missionId);return `<article class="claim-review-card"><div class="claim-review-main"><span class="eyebrow">${esc(mission?.platform||item.platform||item.missionId)} · +${Number(item.xp)||0} XP</span><b>${esc(item.username)}</b><span>${esc(item.proof)}</span><small>Check the player’s membership or follow before approval.</small></div><div class="claim-review-actions"><button class="button button-secondary" data-community-xp-decision="${esc(item.id)}" data-decision="declined">DENY</button><button class="button button-primary" data-community-xp-decision="${esc(item.id)}" data-decision="approved">APPROVE XP</button></div></article>`;}).join(''):'<div class="empty-state">No community XP claims are waiting.</div>';}
  function renderAdminMembers(query='') {
    const host = document.getElementById('admin-member-list'); if (!host) return;
    if (!can(currentStaffRole(), 'manageMembers')) { host.innerHTML = '<div class="empty-state">This staff role cannot manage member accounts.</div>'; return; }
    const source=databaseMode?liveMemberDirectory:demoMembers;
    const list=source.map(member=>({...member,...(data.memberOverrides[member.name]||{})})).filter(member=>`${member.name} ${member.faction} ${member.game} ${member.rank}`.toLowerCase().includes(query.toLowerCase()));
    host.innerHTML = list.length ? list.map(member => { const removed = data.removedMembers.includes(member.name), staff = staffRecord(member.name),mod=moderatorBadgeFor(member.name),record=data.memberOverrides[member.name]||{},active=isMemberRestricted(member.name); return `<article class="admin-member-card"><div class="admin-member-row"><span class="avatar ${member.color}">${member.initial}</span><span class="admin-member-summary"><b>${esc(member.name)} ${staff ? `<i class="member-staff-badge">${esc(staffBadgeName(staff.role))}</i>` : mod?'<i class="member-staff-badge">COMMUNITY MOD</i>':''}</b><small>${esc(member.faction)} · ${esc(member.game)} · ${esc(member.rank)} · LVL ${member.level} · ${member.warnings || 0} warnings${active ? ` · ${String(record.status||'SUSPENDED').toUpperCase()} ${record.status==='suspended'?timeRemaining(record.endsAt):''}` : ''}${removed ? ' · REMOVED' : ''}</small></span><div class="admin-member-actions">${databaseMode?`<button type="button" class="admin-open-profile" data-admin-open-profile="${esc(member.id)}">OPEN PROFILE</button><button data-admin-member-action="warn" data-member-id="${esc(member.name)}">WARN</button><button data-admin-member-action="restore" data-member-id="${esc(member.name)}">RESTORE</button>`:`<button data-admin-member-action="edit" data-member-id="${esc(member.name)}">EDIT</button><button data-admin-member-action="warn" data-member-id="${esc(member.name)}">WARN</button><button data-admin-member-action="restore" data-member-id="${esc(member.name)}">RESTORE</button><button data-admin-member-action="remove" data-member-id="${esc(member.name)}">${removed ? 'REINSTATE' : 'REMOVE'}</button>`}</div></div><details class="sanction-controls"><summary>Sanction member</summary><div class="sanction-fields"><label>SUSPENSION LENGTH<select data-sanction-duration="${esc(member.name)}"><option value="1">1 hour</option><option value="12">12 hours</option><option value="72">3 days</option><option value="168">1 week</option></select></label><label>REASON<select data-sanction-reason="${esc(member.name)}"><option>Spam</option><option>Harassment</option><option>Hate or abusive content</option><option>Inappropriate content</option><option>Disruptive behaviour</option><option>Other</option></select></label><fieldset><legend>RESTRICT THESE CATEGORIES</legend><label><input type="checkbox" value="chat" data-sanction-category="${esc(member.name)}" checked> Platform chat</label><label><input type="checkbox" value="premium" data-sanction-category="${esc(member.name)}"> Premium</label><label><input type="checkbox" value="arcade" data-sanction-category="${esc(member.name)}"> Arcade</label><label><input type="checkbox" value="community" data-sanction-category="${esc(member.name)}"> Community</label></fieldset><button type="button" data-admin-member-action="suspend" data-member-id="${esc(member.name)}">SUSPEND SELECTED TIME</button><label>BAN REASON<select data-ban-reason="${esc(member.name)}"><option>Repeated rule violations</option><option>Harassment or threats</option><option>Hate or abusive content</option><option>Spam or malicious activity</option><option>Other</option></select></label><button type="button" class="danger-action" data-admin-member-action="ban" data-member-id="${esc(member.name)}">BAN MEMBER</button></div></details></article>`; }).join('') : '<div class="empty-state">No members match that search.</div>';
    renderSanctions();
  }
  function applyAdminPermissions() {
    const role = staffRecord(data.profile.display)?.role || (moderatorAssignmentsFor(data.profile.display).length?'Moderator':'');
    document.querySelectorAll('[data-admin-permission]').forEach(section => { section.hidden = !can(role, section.dataset.adminPermission); });
    document.querySelectorAll('[data-owner-only]').forEach(section => { section.hidden = role !== 'Owner'; });
  }
  document.getElementById('premium-application-form').addEventListener('submit',async e=>{
    e.preventDefault();const fd=new FormData(e.currentTarget),type=String(fd.get('type')),selectedPlatform=String(fd.get('platform')||''),platform=selectedPlatform==='Other'?String(fd.get('otherPlatform')||'').trim():selectedPlatform,amountGbp=type==='One-time donation'?Number(fd.get('amount')):0;
    if(type==='One-time donation'&&(!Number.isFinite(amountGbp)||amountGbp<=0)){showToast('Enter the donation amount in GBP.');return;}
    const application={id:'premium-'+Date.now(),username:data.profile.display,type,kind:type==='One-time donation'?'donation':'subscription',amountGbp,amount:String(amountGbp||''),durationMonths:type==='One-time donation'?0:Number(fd.get('durationMonths')||1),platform,reference:String(fd.get('reference')).trim(),status:'pending',submittedAt:new Date().toISOString()};
    if(databaseMode){try{if(!data.currentUserId)throw new Error('Sign in and confirm your email before sending a support request.');const backend=await window.VABackendReady;await backend.submitSupportApplication({user_id:data.currentUserId,category:application.kind,provider:platform,plan_key:type,external_reference:application.reference,donation_amount_gbp:application.kind==='donation'?amountGbp:null,access_code:null});const auth=await backend.currentUser();await hydrateBackendUser(backend,auth.user);e.currentTarget.reset();renderPremiumAccess();renderPremiumClaims();showToast('Support request sent to staff for verification.');}catch(error){showToast(error.message||'Support request could not be sent.');}return;}
    data.premiumApplications.push(application);persist();renderPremiumAccess();renderPremiumClaims();showToast('VA Plus support request sent for review.');
  });
  document.getElementById('staff-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (!can(staffRecord(data.profile.display)?.role, 'manageStaff')) { showToast('Your staff role cannot assign access.'); return; }
    const fd = new FormData(e.currentTarget), username = String(fd.get('username')).trim(), role = String(fd.get('role'));
    if (staffRecord(username)) { showToast(`${username} already has staff access.`); return; }
    if (databaseMode) { try { const backend=await window.VABackendReady,account=await backend.profileByUsername(username); if(!account)throw new Error('No player account matches that exact site username.'); const roleKey=({Administrator:'administrator',Moderator:'moderator','Content Manager':'content_manager'})[role]; if(!roleKey)throw new Error('Choose a supported site role.'); await backend.saveStaffAssignment(account.id,roleKey,[],data.currentUserId); await refreshBackendAdminData(); e.currentTarget.reset(); showToast(`${account.username} assigned ${role} access and a staff badge.`); } catch(error) { showToast(error.message||'Staff role could not be saved.'); } return; }
    data.staffAccess.push({id:`staff-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,username,gameHandle:String(fd.get('gameHandle') || '').trim(),role});
    persist(); e.currentTarget.reset(); renderAdminStaff(); renderMembers(); showToast(`${username} assigned ${role} access and a staff badge.`);
  });
  document.getElementById('staff-list').addEventListener('click', async e => {
    const save = e.target.closest('[data-save-staff]'), remove = e.target.closest('[data-remove-staff]');
    if (!can(staffRecord(data.profile.display)?.role, 'manageStaff')) return;
    if (save) { const person = data.staffAccess.find(item => item.id === save.dataset.saveStaff); const select = document.querySelector(`[data-staff-role="${CSS.escape(save.dataset.saveStaff)}"]`); if (person && person.role !== 'Owner') { if(databaseMode){try{const roleKey=({Administrator:'administrator',Moderator:'moderator','Content Manager':'content_manager'})[select.value],backend=await window.VABackendReady;await backend.saveStaffAssignment(person.id,roleKey,person.role==='Moderator'?(person.scopes||[]):[],data.currentUserId);await refreshBackendAdminData();showToast(`${person.username} role and badge updated.`);}catch(error){showToast(error.message||'Staff role could not be updated.');}}else{person.role = select.value; persist(); renderAdminStaff(); renderMembers(); showToast(`${person.username} role and badge updated.`);} } }
    if (remove) { const person = data.staffAccess.find(item => item.id === remove.dataset.removeStaff); if (person && person.role !== 'Owner') { if(databaseMode){try{const backend=await window.VABackendReady;await backend.removeStaffAssignment(person.id);await refreshBackendAdminData();showToast(`${person.username} staff access removed.`);}catch(error){showToast(error.message||'Staff access could not be removed.');}}else{data.staffAccess = data.staffAccess.filter(item => item.id !== person.id); persist(); renderAdminStaff(); renderMembers(); showToast(`${person.username} staff access removed.`);} } }
  });
  document.getElementById('moderator-assignment-form').addEventListener('submit',async e=>{e.preventDefault();if(!can(staffRecord(data.profile.display)?.role,'manageModerators')){showToast('Only admins can assign moderator areas.');return;}const fd=new FormData(e.currentTarget),username=String(fd.get('username')||'').trim(),scopes=Array.from(e.currentTarget.querySelectorAll('[name="modAssignScopes"]:checked')).map(input=>input.value);if(!username||!scopes.length){showToast('Enter a username and choose at least one area.');return;}if(staffRecord(username)&&staffRecord(username).role!=='Moderator'){showToast(staffRecord(username).role==='Owner'?'The owner already has full access.':'This account has a site-wide role; manage it in Site Admins.');return;}if(databaseMode){try{const backend=await window.VABackendReady,account=await backend.profileByUsername(username);if(!account)throw new Error('No player account matches that exact site username.');await backend.saveModeratorScopes(account.id,scopes,data.currentUserId);await refreshBackendAdminData();e.currentTarget.reset();showToast(`${account.username} assigned to ${scopes.length} moderation area${scopes.length===1?'':'s'}.`);}catch(error){showToast(error.message||'Moderator scopes could not be saved.');}return;}for(const scope of scopes)if(!data.moderatorAssignments.some(item=>item.username.toLowerCase()===username.toLowerCase()&&item.scope===scope))data.moderatorAssignments.push({id:`mod-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,username,scope,assignedBy:data.profile.display,assignedAt:new Date().toISOString()});persist();e.currentTarget.reset();renderAdminModerators();renderMembers();showToast(`${username} assigned to ${scopes.length} moderation area${scopes.length===1?'':'s'}.`);});
  document.getElementById('staff-notes-form').addEventListener('submit',async e=>{e.preventDefault();if(!can(staffRecord(data.profile.display)?.role|| (moderatorAssignmentsFor(data.profile.display).length?'Moderator':''),'staffNotes')){showToast('Only assigned staff can post to this board.');return;}const text=String(new FormData(e.currentTarget).get('note')||'').trim();if(!text)return;if(databaseMode){try{const backend=await window.VABackendReady,row=await backend.addStaffNote(text,data.currentUserId);data.staffNotes.unshift({id:row.id,text:row.body,status:'blank',createdBy:data.profile.display,createdAt:row.created_at});e.currentTarget.reset();renderAdminNotes();}catch(error){showToast(error.message||'Note could not be saved.');}return;}data.staffNotes.push({id:`note-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,text,status:'blank',createdBy:data.profile.display,createdAt:new Date().toISOString()});persist();e.currentTarget.reset();renderAdminNotes();});
  document.getElementById('staff-notes-list').addEventListener('change',async e=>{const select=e.target.closest('[data-note-status]'),check=e.target.closest('[data-note-done]');if((!select&&!check)||!can(staffRecord(data.profile.display)?.role|| (moderatorAssignmentsFor(data.profile.display).length?'Moderator':''),'staffNotes'))return;const id=select?.dataset.noteStatus||check?.dataset.noteDone,note=data.staffNotes.find(item=>item.id===id);if(note){const status=check?(check.checked?'done':'blank'):select.value;if(databaseMode){try{const backend=await window.VABackendReady;await backend.updateStaffNote(id,status==='done'?'done':status==='progress'?'in_progress':'open',data.currentUserId);note.status=status;renderAdminNotes();}catch(error){showToast(error.message||'Note status could not be saved.');}}else{note.status=status;persist();renderAdminNotes();}}});
  document.getElementById('admin-member-search').addEventListener('input', e => renderAdminMembers(e.target.value));
  document.getElementById('admin-member-list').addEventListener('click', e => { const button=e.target.closest('[data-admin-member-action]'); if(button && !can(currentStaffRole(),'manageMembers')) showToast('Your staff role cannot manage members.'); });
  document.getElementById('faction-form').addEventListener('submit', e => {
    e.preventDefault(); const f = new FormData(e.currentTarget); const name = String(f.get('name')).trim();
    data.factions.push({ name, game:String(f.get('game')).trim(), description:String(f.get('description')).trim(), emblem:String(f.get('emblem')).trim(), leader:String(f.get('leader') || data.profile.display).trim(), discordRole:String(f.get('discordRole')).trim(), permissions:String(f.get('permissions')).trim(), ranks:String(f.get('ranks') || 'Recruit, Member, Leader').split(',').map(x=>x.trim()).filter(Boolean), status:String(f.get('recruitment') || 'Open') });
    persist(); e.currentTarget.reset(); renderAdminFactions(); showToast(`${name} added to the local preview.`);
  });
  document.getElementById('admin-faction-list').addEventListener('click', e => { const b=e.target.closest('[data-remove-faction]'); if(!b)return; data.factions.splice(Number(b.dataset.removeFaction),1); persist(); renderAdminFactions(); });
  document.getElementById('manage-factions').addEventListener('click', () => openModal('profile'));

  async function openDrawer(kind) {
    if(kind!=='notifications'){route('platform');return;}
    const drawer=document.getElementById('utility-drawer'),title=document.getElementById('drawer-title'),eyebrow=document.getElementById('drawer-eyebrow'),content=document.getElementById('drawer-content');
    title.textContent='Notifications';eyebrow.textContent='ACCOUNT + STAFF ACTIVITY';
    if(databaseMode&&data.currentUserId)await refreshAccountNotifications();
    const username=String(data.profile?.display||'').trim().toLowerCase(),pins=(data.notifications||[]).filter(note=>note.type==='pin'&&String(note.username||'').trim().toLowerCase()===username),attention=data.adminAttention||[];
    let markedRead=false;pins.forEach(note=>{if(!note.read){note.read=true;markedRead=true;}});if(markedRead)persist();
    if(databaseMode&&data.currentUserId&&(data.databaseNotifications||[]).some(note=>!note.read_at)){
      try{const backend=await window.VABackendReady;await backend.markNotificationsRead(data.currentUserId);data.databaseNotifications=(data.databaseNotifications||[]).map(note=>({...note,read_at:note.read_at||new Date().toISOString()}));}catch(error){console.warn('Notifications could not be marked read:',error.message);}
    }
    updateNotificationBadge();
    const serverRows=(data.databaseNotifications||[]).slice(0,25);
    const savedHtml=`<div class="drawer-section-head"><div class="drawer-section-label">ACCOUNT NOTIFICATIONS</div>${serverRows.length?'<button type="button" class="notification-clear-all" data-clear-notifications>CLEAR ALL</button>':''}</div>${serverRows.length?serverRows.map(note=>`<div class="notification-item notification-row"><i class="notice-dot ${note.read_at?'read':''}"></i><button type="button" class="notification-open" data-notification-route="${['platform','community','home'].includes(String(note.target_url||'').replace('#',''))?String(note.target_url).replace('#',''):'home'}"><b>${esc(note.title)}</b><small>${esc(note.body)}</small><time>${new Date(note.created_at).toLocaleString('en-GB',{dateStyle:'short',timeStyle:'short'})}</time></button><button type="button" class="notification-dismiss" data-dismiss-notification="${esc(note.id)}" aria-label="Dismiss notification" title="Dismiss">×</button></div>`).join(''):'<div class="empty-state">No account notifications.</div>'}`;
    const staffHtml=attention.length?`<div class="drawer-section-label">NEEDS STAFF ATTENTION</div>${attention.map(item=>`<button type="button" class="notification-item admin-attention-item" data-admin-review-target="${esc(item.target)}" ${item.tab?`data-admin-review-tab="${esc(item.tab)}"`:''}><i class="notice-dot attention-dot"></i><span><b>${esc(item.label)}</b><small>${Number(item.count)} awaiting review · Open queue ↗</small></span></button>`).join('')}`:'';
    const pinHtml=`<div class="drawer-section-head"><div class="drawer-section-label">PINNED MESSAGE ALERTS</div>${pins.length?'<button type="button" class="notification-clear-all" data-clear-pin-notifications>CLEAR</button>':''}</div>${pins.length?pins.map(note=>`<div class="notification-item notification-row"><i class="notice-dot"></i><span><b>${esc(note.by)} pinned your message.</b><small>In ${esc(note.room)}</small><time>${new Date(note.at).toLocaleString('en-GB',{dateStyle:'short',timeStyle:'short'})}</time></span><button type="button" class="notification-dismiss" data-dismiss-pin="${esc(note.id)}" aria-label="Dismiss pinned message notification" title="Dismiss">×</button></div>`).join(''):'<div class="empty-state">No pinned-message notifications.</div>'}`;
    content.innerHTML=savedHtml+staffHtml+pinHtml;
    content.querySelectorAll('[data-notification-route]').forEach(button=>button.addEventListener('click',()=>{closeDrawer();route(button.dataset.notificationRoute);}));
    content.querySelectorAll('[data-dismiss-notification]').forEach(button=>button.addEventListener('click',async()=>{try{const backend=await window.VABackendReady;await backend.deleteNotification(button.dataset.dismissNotification,data.currentUserId);data.databaseNotifications=(data.databaseNotifications||[]).filter(note=>String(note.id)!==button.dataset.dismissNotification);await openDrawer('notifications');}catch(error){showToast(error.message||'Could not dismiss notification.');}}));
    content.querySelector('[data-clear-notifications]')?.addEventListener('click',async()=>{try{const backend=await window.VABackendReady;await backend.clearNotifications(data.currentUserId);data.databaseNotifications=[];data.notifications=(data.notifications||[]).filter(note=>!(note.type==='pin'&&String(note.username||'').trim().toLowerCase()===username));persist();updateNotificationBadge();await openDrawer('notifications');}catch(error){showToast(error.message||'Could not clear notifications.');}});
    content.querySelectorAll('[data-dismiss-pin]').forEach(button=>button.addEventListener('click',()=>{data.notifications=(data.notifications||[]).filter(note=>String(note.id)!==button.dataset.dismissPin);persist();updateNotificationBadge();openDrawer('notifications');}));
    content.querySelector('[data-clear-pin-notifications]')?.addEventListener('click',()=>{data.notifications=(data.notifications||[]).filter(note=>!(note.type==='pin'&&String(note.username||'').trim().toLowerCase()===username));persist();updateNotificationBadge();openDrawer('notifications');});
    document.getElementById('drawer-backdrop').classList.add('open');drawer.classList.add('open');drawer.setAttribute('aria-hidden','false');
  }
  async function refreshAccountNotifications(){
    if(!databaseMode||!data.currentUserId)return;
    try{const backend=await window.VABackendReady;data.databaseNotifications=await backend.notifications(data.currentUserId);updateNotificationBadge();}
    catch(error){console.warn('Account notifications could not refresh:',error.message);}
  }
  function closeDrawer() { document.getElementById('drawer-backdrop').classList.remove('open'); const d=document.getElementById('utility-drawer'); d.classList.remove('open'); d.setAttribute('aria-hidden','true'); }
  document.getElementById('notification-button').addEventListener('click',()=>openDrawer('notifications'));
  document.getElementById('messages-button').addEventListener('click',()=>route('platform'));
  document.getElementById('platform-chat-members').addEventListener('click',e=>{const chip=e.target.closest('[data-chat-mention]');if(!chip)return;const input=document.querySelector('#platform-chat-form input');if(!input||input.disabled)return;const start=input.selectionStart??input.value.length,end=input.selectionEnd??start;input.setRangeText('@'+chip.dataset.chatMention+' ',start,end,'end');input.focus();});
  document.getElementById('platform-roster-toggle').addEventListener('click',()=>{const roster=document.getElementById('platform-roster'),button=document.getElementById('platform-roster-toggle'),collapsed=roster.classList.toggle('collapsed');button.setAttribute('aria-expanded',String(!collapsed));button.textContent=collapsed?'SHOW':'HIDE';});
  document.querySelectorAll('[data-roster-filter]').forEach(button=>button.addEventListener('click',()=>{chatRosterFilter=button.dataset.rosterFilter;renderPlatformChat();}));
  const refreshChatOnTimer=()=>{if(!document.hidden&&document.getElementById('page-platform')?.classList.contains('active')&&databaseMode&&data.currentUserId){refreshLiveChat(data.activeChatRoom,false);}};
  setInterval(refreshChatOnTimer,12000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshChatOnTimer();});
  document.getElementById('platform-chat-form').addEventListener('submit',async e=>{e.preventDefault();const room=chatRooms().find(item=>item.id===data.activeChatRoom)||chatRooms()[0],restriction=chatRoomAccess(room);if(restriction){showToast(restriction==='account'?'Create your account before joining chat.':'This account cannot post in that room.');return;}const input=e.currentTarget.elements.message,text=String(input.value||'').trim();if(!text)return;if(databaseMode){try{const backend=await window.VABackendReady;await backend.sendMessage(room.id,data.currentUserId,text);input.value='';await refreshLiveChat(room.id,false);renderAdminChatReview();return;}catch(error){showToast(error.message||'Message could not be sent.');return;}}data.platformChats=data.platformChats||{};data.platformChats[room.id]=data.platformChats[room.id]||[];data.platformChats[room.id].push({id:`chat-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,author:data.profile.display,rank:room.factionId?factionRankFor(data.profile.display,room.factionId):'Player',text,createdAt:new Date().toISOString()});input.value='';persist();renderPlatformChat();renderAdminChatReview();});
  document.getElementById('drawer-close').addEventListener('click',closeDrawer);
  document.getElementById('drawer-backdrop').addEventListener('click',closeDrawer);

  const monthlyGameNames={snake:'Snake',ladders:'Snakes & Ladders',reaction:'Reaction test',tetris:'Tetris',checkers:'Checkers','connect-four':'Connect 4',noughts:'Noughts & Crosses',chess:'Chess',pacman:'Pac-Man','space-invaders':'Space Invaders',dino:'Dino Run',pong:'Pong','flappy-bird':'Flappy Bird',breakout:'Breakout'};
  let monthlyArcadeRows=[];
  function renderMonthlyArcadeBoards(){
    const month=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date());
    document.querySelectorAll('.game-card button[data-game]').forEach(button=>{
      const card=button.closest('.game-card'),game=button.dataset.game;if(!card||card.querySelector('[data-monthly-board]'))return;
      const details=document.createElement('details');details.className='monthly-game-board';details.dataset.monthlyBoard=game;details.innerHTML='<summary>MONTHLY LEADERBOARD <span>'+esc(month.toUpperCase())+'</span></summary><div class="monthly-board-content" data-board-rows="'+esc(game)+'"><div class="empty-state">Sign in to load this month’s scores.</div></div>';
      card.querySelector('.game-card-info')?.append(details);
    });
    const selected=document.querySelector('#game-mount [data-monthly-board]');if(selected){const game=selected.dataset.monthlyBoard;selected.querySelector('summary span').textContent=month.toUpperCase();}
    document.querySelectorAll('[data-board-rows]').forEach(host=>{
      const game=host.dataset.boardRows,rows=monthlyArcadeRows.filter(row=>row.game_key===game);
      if(databaseMode&&(!data.currentUserId||!['snake','ladders','noughts','tetris','checkers','connect-four','chess'].includes(game))){host.innerHTML='<div class="empty-state">'+(!data.currentUserId?'Sign in to view monthly scores.':'Verified monthly scoreboards for this game are coming soon.')+'</div>';return;}
      if(!data.currentUserId){host.innerHTML='<div class="empty-state">Sign in to view this month’s leaderboard.</div>';return;}
      host.innerHTML=rows.length?'<ol class="monthly-board-list">'+rows.map(row=>'<li><span class="monthly-board-place">#'+Number(row.place)+'</span>'+(row.avatar_url?'<img src="'+esc(row.avatar_url)+'" alt="">':'<span class="monthly-board-avatar">'+esc((row.username||'P')[0].toUpperCase())+'</span>')+'<button type="button" data-view-profile="'+esc(row.user_id)+'">'+esc(row.username)+'</button><small>LVL '+Number(row.player_level||1)+'</small><b>'+num(row.score)+'</b></li>').join('')+'</ol>':'<div class="empty-state">No verified '+(game==='snake'?'Snake':game==='ladders'?'Snakes & Ladders':game==='tetris'?'Tetris':game==='checkers'?'Checkers':game==='chess'?'Chess':'Noughts & Crosses')+' scores yet this month. Finish a run to set the first score.</div>';
    });
  }
  async function refreshMonthlyArcadeBoards(){monthlyArcadeRows=[];if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;monthlyArcadeRows=await backend.monthlyArcadeLeaderboard()||[]}catch(error){console.warn('Monthly arcade scores could not load:',error.message)}}renderMonthlyArcadeBoards();}
  async function submitMonthlyArcadeScore(){return;}
  function factionRankKey(factionId,rank){if(factionId==='house-volkah'&&String(rank).toLowerCase().includes('council'))return 'council';return slug(String(rank).split(' — ')[0]);}
  function manageableFactionIds(){
    const role=currentStaffRole(),scopes=moderatorAssignmentsFor(data.profile.display).map(item=>item.scope);
    if(['Owner','Administrator'].includes(role)||scopes.includes('manage-factions'))return ['house-volkah','ueeif','vampiric-hierarchy','volkori-family'];
    return scopes.filter(scope=>scope.startsWith('faction:')).map(scope=>scope.slice(8));
  }
  function openGame(kind) {
    closeGame();
    trackArcadePlay(kind);
    const titles={snake:'Snake',ladders:'Snakes & Ladders',reaction:'Reaction test',tetris:'Tetris',checkers:'Checkers','connect-four':'Connect 4',noughts:'Noughts & Crosses',chess:'Chess',pacman:'Pac-Man','space-invaders':'Space Invaders',dino:'Dino Run',pong:'Pong','flappy-bird':'Flappy Bird',breakout:'Breakout'};
    document.getElementById('game-title').textContent=titles[kind]||'Arcade game';
    document.getElementById('game-mode-label').textContent=kind==='chess'?'ARCADE GAME // VS AI':['ladders','checkers','noughts'].includes(kind)?'ARCADE GAME // VS CPU':'ARCADE GAME // QUICK PLAY';
    const mount=document.getElementById('game-mount');
    if(kind==='snake') renderSnake(mount); else if(kind==='reaction') renderReaction(mount); else if(kind==='tetris') renderTetris(mount); else if(kind==='checkers') renderCheckers(mount); else if(kind==='connect-four') renderConnectFour(mount); else if(kind==='noughts') renderNoughts(mount); else if(kind==='chess') renderChess(mount); else if(kind==='pacman') renderPacman(mount); else if(kind==='space-invaders') renderSpaceInvaders(mount); else if(kind==='dino') renderDino(mount); else if(kind==='pong') renderPong(mount); else if(kind==='flappy-bird') renderFlappy(mount); else if(kind==='breakout') renderBreakout(mount); else renderLadders(mount);
    const board=document.createElement('details');board.className='monthly-game-board game-modal-monthly-board';board.dataset.monthlyBoard=kind;board.innerHTML='<summary>MONTHLY LEADERBOARD <span></span></summary><div class="monthly-board-content" data-board-rows="'+esc(kind)+'"></div>';mount.appendChild(board);refreshMonthlyArcadeBoards();
        const guides={snake:'Use the arrow keys to steer. Collect the glowing food to grow. Avoid walls and your own tail.',ladders:'Roll the die and move along the board. Ladders move you up; snakes send you back. Reach the final square to win.',reaction:'Wait for the panel to turn green, then click as fast as you can. Clicking too early ends the attempt.',tetris:'Use left/right to move, down to drop, up to rotate. Complete full rows to score; press Space for a hard drop.',checkers:'Select one of your pieces, then choose a diagonal square. Jump opposing pieces to capture them; reach the far edge to crown. Complete verified matches to earn XP.', 'connect-four':'Drop four discs in a row before the CPU. Choose a column; discs fall to the lowest open space. Wins earn 100 XP and completed matches earn 15 XP.',noughts:'Take turns placing X and O. Make a line of three horizontally, vertically or diagonally before your opponent.',chess:'You play White against the Arcade CPU as Black. Tap a piece, then a highlighted square. Pawns, rooks, bishops, knights, queens and kings move by standard rules; pawns promote to queens. Castling and en passant are supported.',pacman:'Use arrow keys or the direction pad to eat every dot. Avoid the roaming ghosts.', 'space-invaders':'Move left and right, then fire to clear the alien wave. Use arrows and Space or the touch controls.',dino:'Press Space, Up or JUMP to leap over the obstacles. The run speeds up as your score grows.',pong:'Move your paddle with W/S, arrow keys, mouse or touch. Return the ball past the CPU paddle.', 'flappy-bird':'Tap, press Space or FLAP to keep the bird in the air and pass through the pipe gaps.',breakout:'Move the paddle with arrows, A/D or mouse. Bounce the ball into every brick.'};
    const guide=document.createElement('details');guide.className='game-howto';guide.innerHTML='<summary>HOW TO PLAY</summary><p>'+esc(guides[kind]||'Use the on-screen controls to play.')+'</p>';mount.prepend(guide);
    document.querySelector('.game-modal').classList.toggle('wide-game',['connect-four','chess','pacman','space-invaders','dino','pong','flappy-bird','breakout'].includes(kind)); document.getElementById('game-backdrop').classList.add('open'); document.getElementById('game-backdrop').setAttribute('aria-hidden','false');
  }
  function closeGame() { cancelAnimationFrame(arcadeFrame); arcadeFrame=0; clearInterval(snakeTimer); clearInterval(tetrisTimer); clearTimeout(reactionTimer); gameTimeouts.forEach(clearTimeout); gameTimeouts=[]; gameKeyController?.abort(); gameKeyController=null; document.getElementById('game-backdrop').classList.remove('open'); document.querySelector('.game-modal').classList.remove('wide-game'); document.getElementById('game-backdrop').setAttribute('aria-hidden','true'); }
  document.getElementById('game-close').addEventListener('click',closeGame);
  document.getElementById('game-backdrop').addEventListener('click',e=>{if(e.target.id==='game-backdrop')closeGame()});

  function renderSnake(mount) {
    mount.innerHTML=`<div class="game-status"><span>RUN SCORE <b id="snake-score">0</b></span><span>PERSONAL BEST <b>${num(data.snakeBest)}</b></span><span id="snake-state">READY</span></div><div class="game-stage"><canvas class="snake-canvas" id="snake-canvas" width="420" height="300" aria-label="Snake game"></canvas></div><div class="game-control-row"><span class="game-help">Use arrow keys or WASD. On touch screens, use the direction pad.</span><div class="mobile-controls"><span></span><button data-dir="up">↑</button><span></span><button data-dir="left">←</button><button data-dir="down">↓</button><button data-dir="right">→</button></div><button class="game-button" id="snake-start">START RUN</button></div>`;
    const canvas=mount.querySelector('#snake-canvas'),ctx=canvas.getContext('2d'),cell=20,cols=21,rows=15;
    let snake,dir,next,food,score,live=false,ended=false,starting=false,runRecord=null,runMoves=[],seedState=1;
    const keyForDirection=value=>value.x===1?'R':value.x===-1?'L':value.y===1?'D':'U';
    function random(){seedState^=seedState<<13;seedState^=seedState>>>17;seedState^=seedState<<5;return (seedState>>>0)/4294967296}
    function nextLocalSeed(){const values=new Uint32Array(1);if(window.crypto?.getRandomValues)window.crypto.getRandomValues(values);else values[0]=Math.floor(Math.random()*4294967295);return values[0]||0x6d2b79f5}
    function spawnFood(){const free=[];for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(!snake.some(part=>part.x===x&&part.y===y))free.push({x,y});return free.length?free[Math.floor(random()*free.length)]:null}
    async function fresh(){
      if(starting)return;
      starting=true;clearInterval(snakeTimer);live=false;runRecord=null;runMoves=[];
      try{
        if(databaseMode&&data.currentUserId){const backend=await window.VABackendReady;runRecord=await backend.startSnakeRun();seedState=Number(runRecord.seed)>>>0||0x6d2b79f5;}
        else seedState=nextLocalSeed();
      }catch(error){starting=false;mount.querySelector('#snake-state').textContent='SERVER UNAVAILABLE';showToast(error.message||'Could not start a verified Snake run.');return;}
      snake=[{x:5,y:7},{x:4,y:7},{x:3,y:7}];dir={x:1,y:0};next={...dir};score=0;food={x:15,y:7};live=true;ended=false;starting=false;mount.querySelector('#snake-score').textContent='0';mount.querySelector('#snake-state').textContent='RUNNING';tickDraw();clearInterval(snakeTimer);snakeTimer=setInterval(step,115);
    }
    function tickDraw(){ctx.fillStyle='#101218';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='rgba(255,255,255,.035)';for(let x=0;x<=cols;x++){ctx.beginPath();ctx.moveTo(x*cell,0);ctx.lineTo(x*cell,canvas.height);ctx.stroke()}for(let y=0;y<=rows;y++){ctx.beginPath();ctx.moveTo(0,y*cell);ctx.lineTo(canvas.width,y*cell);ctx.stroke()}if(food){ctx.fillStyle='#f2cc74';ctx.shadowColor='#f2cc74';ctx.shadowBlur=10;ctx.fillRect(food.x*cell+6,food.y*cell+6,8,8);ctx.shadowBlur=0}snake?.forEach((p,i)=>{ctx.fillStyle=i?'#ba3d47':'#f15c60';ctx.fillRect(p.x*cell+2,p.y*cell+2,cell-4,cell-4)});}
    async function finish(){
      clearInterval(snakeTimer);live=false;ended=true;mount.querySelector('#snake-state').textContent='RUN COMPLETE';mount.querySelector('#snake-start').textContent='RUN AGAIN';tickDraw();
      if(databaseMode){
        if(!data.currentUserId){showToast('Sign in to save Snake scores or earn XP.');return;}
        if(!runRecord){showToast('This run could not be verified, so no XP was awarded.');return;}
        try{
          const backend=await window.VABackendReady,result=await backend.finishSnakeRun(runRecord.runId,runMoves);
          score=Number(result.score)||0;mount.querySelector('#snake-score').textContent=String(score);
          if(score>data.snakeBest){data.snakeBest=score;persist();updateGameBestLabels()}
          showToast(result.xp_reward?'+15 XP · Verified Snake run':result.already_counted?'Snake run already recorded.':'Verified Snake score saved.');
          try{await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(refreshError){console.warn('Snake reward saved; wallet refresh failed:',refreshError.message);}
        }catch(error){showToast(error.message||'Snake result could not be confirmed. Check your XP before restarting the run.');}
        return;
      }
      if(score>data.snakeBest){data.snakeBest=score;persist();updateGameBestLabels()}
      submitMonthlyArcadeScore('snake',score);award(15,'snake');
    }
    function step(){
      if(!live)return;
      dir=next;runMoves.push(keyForDirection(dir));
      const head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
      if(head.x<0||head.y<0||head.x>=cols||head.y>=rows||snake.some((p,i)=>i>0&&p.x===head.x&&p.y===head.y)){void finish();return}
      snake.unshift(head);
      if(head.x===food.x&&head.y===food.y){score+=10;mount.querySelector('#snake-score').textContent=String(score);food=spawnFood();if(!food){void finish();return}}
      else snake.pop();
      tickDraw();
    }
    function setdir(key){const map={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};if(!map[key])return;const [x,y]=map[key];if(x!==-dir.x||y!==-dir.y)next={x,y};}
    mount.querySelector('#snake-start').addEventListener('click',()=>void fresh());
    mount.querySelectorAll('[data-dir]').forEach(b=>b.addEventListener('click',()=>setdir({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[b.dataset.dir])));
    const keyHandler=e=>{if(!live)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(e.key)){e.preventDefault();setdir(e.key)}};
    gameKeyController=new AbortController();window.addEventListener('keydown',keyHandler,{signal:gameKeyController.signal});
    ctx.fillStyle='#101218';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#555a65';ctx.font='11px DM Mono';ctx.textAlign='center';ctx.fillText('Press START RUN to play',canvas.width/2,canvas.height/2);ctx.strokeStyle='rgba(255,255,255,.035)';for(let x=0;x<=cols;x++){ctx.beginPath();ctx.moveTo(x*cell,0);ctx.lineTo(x*cell,canvas.height);ctx.stroke()}for(let y=0;y<=rows;y++){ctx.beginPath();ctx.moveTo(0,y*cell);ctx.lineTo(canvas.width,y*cell);ctx.stroke()}
  }
  function renderReaction(mount) {
    mount.innerHTML=`<div class="game-status"><span>PERSONAL BEST <b>${data.reactionBest?`${data.reactionBest} ms`:'—'}</b></span><span>RUN REWARD <b>${databaseMode?'COMING SOON':'+20 XP'}</b></span><span id="reaction-round">ROUND READY</span></div><div class="game-stage"><button class="reaction-stage" id="reaction-stage"><span>Tap to begin</span><small>Wait for the green signal.</small></button></div><div class="game-control-row"><span class="game-help">Don't click early. False starts reset the round.</span><span class="dice-result" id="reaction-result"></span></div>`;
    const stage=mount.querySelector('#reaction-stage'),result=mount.querySelector('#reaction-result'),round=mount.querySelector('#reaction-round');
    stage.addEventListener('click',()=>{
      if(stage.classList.contains('waiting')){clearTimeout(reactionTimer);stage.classList.remove('waiting');stage.querySelector('span').textContent='Too soon!';stage.querySelector('small').textContent='Wait for green, then tap.';round.textContent='FALSE START';return}
      if(stage.classList.contains('ready')){const elapsed=Date.now()-reactionStarted;stage.classList.remove('ready');stage.querySelector('span').textContent=`${elapsed} ms`;stage.querySelector('small').textContent='Tap to try again.';result.textContent=elapsed<250?'FAST REFLEXES ✦':'RUN COMPLETE';round.textContent='ROUND COMPLETE';if(!data.reactionBest||elapsed<data.reactionBest){data.reactionBest=elapsed;persist();updateGameBestLabels()}submitMonthlyArcadeScore('reaction',Math.max(0,1000-elapsed));award(20,'reaction');return}
      stage.classList.add('waiting');stage.querySelector('span').textContent='Wait for it...';stage.querySelector('small').textContent='';round.textContent='SIGNAL PENDING';result.textContent='';reactionTimer=setTimeout(()=>{stage.classList.remove('waiting');stage.classList.add('ready');stage.querySelector('span').textContent='TAP NOW';stage.querySelector('small').textContent='';reactionStarted=Date.now();round.textContent='SIGNAL LIVE'},900+Math.random()*2600);
    });
  }
  function renderLadders(mount) {
    ladder={player:0,cpu:0,turn:'player',done:false};
    const ladders={3:22,8:30,20:41,28:74,50:67,71:91,80:99},snakes={17:7,54:34,62:19,64:60,87:36,93:73,95:75,98:79};
    mount.innerHTML=`<div class="game-status"><span>YOU <b id="ladder-player">START</b></span><span class="dice-result" id="ladder-dice">ROLL TO START</span><span>ARCADE CPU <b id="ladder-cpu">START</b></span></div><div class="game-stage"><div class="ladders-board" id="ladders-board"></div></div><div class="game-control-row"><span class="game-help" id="ladder-hint">Roll a six-sided die. First player to 100 wins.</span><div class="ladders-controls"><span class="mobile-controls"></span><button class="game-button" id="dice-roll">ROLL DICE 🎲</button></div></div>`;
    const board=mount.querySelector('#ladders-board');
    for(let row=9;row>=0;row--){const nums=row%2===1?Array.from({length:10},(_,i)=>row*10+10-i):Array.from({length:10},(_,i)=>row*10+i+1);nums.forEach(n=>{const cell=document.createElement('div');cell.className='ladder-cell';cell.dataset.cell=n;cell.textContent=n;if(ladders[n]){cell.classList.add('special');cell.title=`Ladder to ${ladders[n]}`}if(snakes[n]){cell.classList.add('special');cell.title=`Snake to ${snakes[n]}`}board.appendChild(cell)})}
    function paint(){board.querySelectorAll('.ladder-cell').forEach(c=>{const n=Number(c.dataset.cell);c.classList.toggle('player',ladder.player===n);c.classList.toggle('cpu',ladder.cpu===n)});mount.querySelector('#ladder-player').textContent=ladder.player||'START';mount.querySelector('#ladder-cpu').textContent=ladder.cpu||'START'}
    const roll=mount.querySelector('#dice-roll');
    let seedState=1,verifiedRun=null,playerRolls=0;
    function random(){seedState^=seedState<<13;seedState^=seedState>>>17;seedState^=seedState<<5;return (seedState>>>0)/4294967296}
    function localSeed(){const a=new Uint32Array(1);if(window.crypto?.getRandomValues)window.crypto.getRandomValues(a);else a[0]=Math.floor(Math.random()*4294967295);return a[0]||0x6d2b79f5}
    async function fresh(){
      roll.disabled=true;verifiedRun=null;playerRolls=0;gameTimeouts.forEach(clearTimeout);gameTimeouts=[];
      if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('ladders');seedState=Number(verifiedRun.seed)>>>0||0x6d2b79f5}catch(error){seedState=localSeed();showToast(error.message||'Server verification is unavailable. This match will not award XP.')}}
      else seedState=localSeed();
      ladder={player:0,cpu:0,turn:'player',done:false};mount.querySelector('#ladder-dice').textContent='ROLL TO START';mount.querySelector('#ladder-hint').textContent='Roll a six-sided die. First player to 100 wins.';roll.textContent='ROLL DICE 🎲';paint();roll.disabled=false;
    }
    async function saveResult(won){
      if(databaseMode){if(!data.currentUserId||!verifiedRun){showToast('This match was not verified, so it did not award XP.');return}
        try{const backend=await window.VABackendReady,result=await backend.finishVerifiedBoardRun('ladders',verifiedRun.runId,{rollCount:playerRolls});showToast(result.xp_reward?'+100 XP · Verified Snakes & Ladders win':won?'Verified match saved.':'Match saved · no win bonus.');try{await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(refreshError){console.warn('Ladders result saved; refresh failed:',refreshError.message)}}
        catch(error){showToast(error.message||'Match could not be verified. No XP awarded.')}return}
      submitMonthlyArcadeScore('ladders',won?100:ladder.player);if(won)award(15,'ladders',{won:true});
    }
    function move(which){if(ladder.done)return;const die=Math.ceil(random()*6);if(which==='player')playerRolls++;const current=ladder[which];let next=current+die;if(next>100)next=current;mount.querySelector('#ladder-dice').textContent=`${which==='player'?'YOU':'CPU'} ROLLED ${die}`;if(ladders[next]){next=ladders[next];mount.querySelector('#ladder-hint').textContent=`Ladder! ${which==='player'?'You':'CPU'} climbed to ${next}.`}else if(snakes[next]){next=snakes[next];mount.querySelector('#ladder-hint').textContent=`Snake! ${which==='player'?'You':'CPU'} slid to ${next}.`}else mount.querySelector('#ladder-hint').textContent=`${which==='player'?'Your':'CPU'} turn.`;ladder[which]=next;paint();if(next===100){ladder.done=true;roll.textContent=which==='player'?'YOU WIN · PLAY AGAIN':'CPU WINS · PLAY AGAIN';void saveResult(which==='player');return}ladder.turn=which==='player'?'cpu':'player';if(ladder.turn==='cpu'){roll.disabled=true;setTimeout(()=>{move('cpu');roll.disabled=false;if(ladder.done)roll.textContent='PLAY AGAIN'},700)}}
    roll.addEventListener('click',()=>{if(ladder.done){void fresh();return}if(ladder.turn==='player')move('player')});paint();void fresh();
  }

  function renderTetris(mount) {
    const shapes=[[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]],[[0,1,1],[1,1,0]],[[1,1,0],[0,1,1]]];
    const colors=['cyan','gold','purple','blue','orange','green','red'];
    let grid=Array.from({length:20},()=>Array(10).fill(0)),piece=null,score=0,lines=0,level=1,live=false,ended=false,seedState=1,verifiedRun=null,placements=[];
    mount.innerHTML=`<div class="game-status"><span>SCORE <b id="tetris-score">0</b></span><span>LINES <b id="tetris-lines">0</b></span><span>LEVEL <b id="tetris-level">1</b></span></div><div class="game-stage tetris-stage"><div class="tetris-board" id="tetris-board" role="grid" aria-label="Tetris board"></div></div><div class="game-control-row"><span class="game-help" id="tetris-state">Press START RUN. Use arrows or buttons; Up rotates, Space drops.</span><div class="tetris-controls"><button type="button" aria-label="Move piece left" title="Move left" data-tetris-action="left">←</button><button type="button" aria-label="Rotate piece" title="Rotate" data-tetris-action="rotate">↻</button><button type="button" aria-label="Move piece right" title="Move right" data-tetris-action="right">→</button><button type="button" aria-label="Move piece down" title="Move down" data-tetris-action="down">↓</button><button type="button" aria-label="Drop piece" data-tetris-action="drop">DROP</button></div><button class="game-button" id="tetris-start">START RUN</button></div>`;
    const board=mount.querySelector('#tetris-board');
    for(let i=0;i<200;i++){const cell=document.createElement('i');cell.className='tetris-cell';board.appendChild(cell)}
    async function fresh(){
      clearInterval(tetrisTimer);verifiedRun=null;placements=[];
      if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('tetris');seedState=Number(verifiedRun.seed)>>>0||0x6d2b79f5}
        catch(error){seedState=localSeed();showToast(error.message||'Server verification is unavailable. This Tetris run will not award XP.')}}
      else seedState=localSeed();
      grid=Array.from({length:20},()=>Array(10).fill(0));score=0;lines=0;level=1;live=true;ended=false;piece=nextPiece();
      mount.querySelector('#tetris-score').textContent='0';mount.querySelector('#tetris-lines').textContent='0';mount.querySelector('#tetris-level').textContent='1';mount.querySelector('#tetris-state').textContent='RUNNING';mount.querySelector('#tetris-start').textContent='RESTART';draw();clearInterval(tetrisTimer);tetrisTimer=setInterval(tick,Math.max(100,700-(level-1)*55))
    }
    function localSeed(){const a=new Uint32Array(1);if(window.crypto?.getRandomValues)window.crypto.getRandomValues(a);else a[0]=Math.floor(Math.random()*4294967295);return a[0]||0x6d2b79f5}
    function random(){seedState^=seedState<<13;seedState^=seedState>>>17;seedState^=seedState<<5;return (seedState>>>0)/4294967296}
    function nextPiece(){const index=Math.floor(random()*shapes.length);return {index,rotation:0,shape:shapes[index].map(row=>[...row]),color:colors[index],x:3,y:0}}
    function collides(candidate,dx=0,dy=0){return candidate.shape.some((row,y)=>row.some((cell,x)=>cell&&(candidate.x+x+dx<0||candidate.x+x+dx>=10||candidate.y+y+dy>=20||(candidate.y+y+dy>=0&&grid[candidate.y+y+dy][candidate.x+x+dx]))))}
    function draw(){const cells=board.children;for(let i=0;i<cells.length;i++){const y=Math.floor(i/10),x=i%10;let color=grid[y][x];if(piece)piece.shape.forEach((row,py)=>row.forEach((v,px)=>{if(v&&piece.x+px===x&&piece.y+py===y)color=colors.indexOf(piece.color)+1}));cells[i].className=`tetris-cell${color?` block color-${color}`:''}`}}
    async function finish(){
      if(ended)return;
      live=false;ended=true;clearInterval(tetrisTimer);mount.querySelector('#tetris-state').textContent='STACK LOCKED · RUN OVER';mount.querySelector('#tetris-start').textContent='PLAY AGAIN';
      if(databaseMode){
        if(!data.currentUserId||!verifiedRun){showToast('This run was not verified, so it did not award XP.');return}
        try{const backend=await window.VABackendReady,result=await backend.finishVerifiedBoardRun('tetris',verifiedRun.runId,{placements});score=Number(result.score)||0;mount.querySelector('#tetris-score').textContent=num(score);if(score>data.tetrisBest){data.tetrisBest=score;persist();updateGameBestLabels()}showToast('+ '+num(result.xp_reward||0)+' XP · Verified Tetris run');try{await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(refreshError){console.warn('Tetris result saved; refresh failed:',refreshError.message)}}
        catch(error){showToast(error.message||'Tetris run could not be verified. No XP was awarded.')}
        return;
      }
      if(score>data.tetrisBest){data.tetrisBest=score;persist();updateGameBestLabels()}submitMonthlyArcadeScore('tetris',score);award(15,'tetris',{progression:level})
    }
    function lock(){if(piece.shape.some((row,y)=>row.some(v=>v&&piece.y+y<0))){void finish();return}placements.push({shapeId:piece.index,rotation:piece.rotation,x:piece.x});piece.shape.forEach((row,y)=>row.forEach((v,x)=>{if(v){const gy=piece.y+y,gx=piece.x+x;grid[gy][gx]=colors.indexOf(piece.color)+1}}));if(ended)return;let cleared=0;grid=grid.filter(row=>{if(row.every(Boolean)){cleared++;return false}return true});while(grid.length<20)grid.unshift(Array(10).fill(0));if(cleared){lines+=cleared;score+=[0,100,300,500,800][cleared]*level;level=1+Math.floor(lines/10);mount.querySelector('#tetris-score').textContent=num(score);mount.querySelector('#tetris-lines').textContent=lines;mount.querySelector('#tetris-level').textContent=level;clearInterval(tetrisTimer);tetrisTimer=setInterval(tick,Math.max(100,700-(level-1)*55))}piece=nextPiece();if(collides(piece)){draw();finish();return}draw()}
    function tick(){if(!live)return;if(!collides(piece,0,1))piece.y++;else lock();draw()}
    function move(action){if(!live)return;if(action==='left'&&!collides(piece,-1,0))piece.x--;else if(action==='right'&&!collides(piece,1,0))piece.x++;else if(action==='down'){if(!collides(piece,0,1)){piece.y++;mount.querySelector('#tetris-score').textContent=num(score)}else lock()}else if(action==='rotate'){const rotated=piece.shape[0].map((_,i)=>piece.shape.map(row=>row[i]).reverse());const before=piece.shape;piece.shape=rotated;if(collides(piece))piece.shape=before;else piece.rotation=(piece.rotation+1)%4}else if(action==='drop'){while(!collides(piece,0,1)){piece.y++;}mount.querySelector('#tetris-score').textContent=num(score);lock()}draw()}
    mount.querySelector('#tetris-start').addEventListener('click',fresh);mount.querySelectorAll('[data-tetris-action]').forEach(button=>button.addEventListener('click',()=>move(button.dataset.tetrisAction)));
    gameKeyController=new AbortController();window.addEventListener('keydown',e=>{const keys={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'rotate',' ':'drop'};if(keys[e.key]&&live){e.preventDefault();move(keys[e.key])}},{signal:gameKeyController.signal});draw();
  }


  function renderConnectFour(mount) {
    const rows=6,cols=7,priority=[3,2,4,1,5,0,6];let board,playerTurn,done,verifiedRun,playerMoves;
    mount.innerHTML='<div class="game-status"><span>YOU <b>CRIMSON</b></span><span id="connect-four-message">Your turn · choose a column.</span><span>ARCADE CPU <b>GOLD</b></span></div><div class="game-stage connect-four-stage"><div class="connect-four-board" id="connect-four-board" role="grid" aria-label="Connect 4 board"></div></div><div class="game-control-row"><span class="game-help">Connect four discs horizontally, vertically or diagonally. A completed match earns XP; a win earns 100.</span><button class="game-button" id="connect-four-reset">NEW MATCH</button></div>';
    const host=mount.querySelector('#connect-four-board');
    function landing(col){for(let row=rows-1;row>=0;row--)if(!board[row][col])return row;return -1}
    function wins(side){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(board[r][c]===side)for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){let count=1;for(const sign of [-1,1]){let rr=r+dr*sign,cc=c+dc*sign;while(rr>=0&&rr<rows&&cc>=0&&cc<cols&&board[rr][cc]===side){count++;rr+=dr*sign;cc+=dc*sign}}if(count>=4)return true}return false}
    function cpuColumn(){for(const col of priority){const row=landing(col);if(row<0)continue;board[row][col]='y';const win=wins('y');board[row][col]=null;if(win)return col}for(const col of priority){const row=landing(col);if(row<0)continue;board[row][col]='r';const threat=wins('r');board[row][col]=null;if(threat)return col}return priority.find(col=>landing(col)>=0)??-1}
    function paint(){host.innerHTML=Array.from({length:cols},(_,col)=>'<button type="button" class="connect-four-column" data-column="'+col+'" aria-label="Drop in column '+(col+1)+'" '+(!playerTurn||done||landing(col)<0?'disabled':'')+'>'+Array.from({length:rows},(_,r)=>{const piece=board[r][col];return '<span class="connect-four-cell '+(piece==='r'?'is-crimson':piece==='y'?'is-gold':'')+'" role="gridcell"></span>'}).join('')+'</button>').join('')}
    async function finish(result){if(done)return;done=true;gameTimeouts.forEach(clearTimeout);gameTimeouts=[];playerTurn=false;paint();const won=result==='r';mount.querySelector('#connect-four-message').textContent=won?'Victory · four in a row!':result==='y'?'CPU wins · run it back.':'Draw · board full.';if(databaseMode){if(!data.currentUserId||!verifiedRun){showToast('This match was not verified, so no XP was awarded.');return}try{const backend=await window.VABackendReady,outcome=await backend.finishVerifiedBoardRun('connect-four',verifiedRun.runId,{moves:playerMoves});showToast(outcome.xp_reward?('+'+num(outcome.xp_reward)+' XP · Verified Connect 4 match'):'Verified Connect 4 result saved.');try{await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(refreshError){console.warn('Connect 4 result saved; refresh failed:',refreshError.message)}}catch(error){showToast(error.message||'Connect 4 match could not be verified. No XP awarded.')}return}submitMonthlyArcadeScore('connect-four',won?1:0);award(won?100:15,'connect-four',{won})}
    function drop(col,side){const row=landing(col);if(row<0)return false;board[row][col]=side;return true}
    function playerMove(col){if(done||!playerTurn||landing(col)<0)return;playerMoves.push(col);drop(col,'r');if(wins('r')){void finish('r');return}if(board.every(row=>row.every(Boolean))){void finish('draw');return}playerTurn=false;paint();mount.querySelector('#connect-four-message').textContent='Arcade CPU is thinking…';const timer=setTimeout(()=>{if(done||!document.getElementById('game-backdrop').classList.contains('open'))return;const cpu=cpuColumn();if(cpu<0){void finish('draw');return}drop(cpu,'y');if(wins('y')){void finish('y');return}if(board.every(row=>row.every(Boolean))){void finish('draw');return}playerTurn=true;paint();mount.querySelector('#connect-four-message').textContent='Your turn · choose a column.'},280);gameTimeouts.push(timer)}
    async function fresh(){done=true;playerTurn=false;verifiedRun=null;playerMoves=[];gameTimeouts.forEach(clearTimeout);gameTimeouts=[];if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('connect-four')}catch(error){showToast(error.message||'Server verification is unavailable. This Connect 4 match will not award XP.')}}board=Array.from({length:rows},()=>Array(cols).fill(null));playerTurn=true;done=false;paint();mount.querySelector('#connect-four-message').textContent='Your turn · choose a column.'}
    host.addEventListener('click',event=>{const button=event.target.closest('[data-column]');if(button)playerMove(Number(button.dataset.column))});
    mount.querySelector('#connect-four-reset').addEventListener('click',()=>void fresh());void fresh();
  }

  function renderCheckers(mount) {
    let board,turn='r',selected=null,forced=null,done=false,verifiedRun=null,moveLog=[],starting=false;
    async function fresh(){if(starting)return;starting=true;done=true;verifiedRun=null;moveLog=[];gameTimeouts.forEach(clearTimeout);gameTimeouts=[];if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('checkers')}catch(error){showToast(error.message||'Server verification is unavailable. This Checkers match will not award XP.')}}board=Array.from({length:8},()=>Array(8).fill(null));for(let y=0;y<3;y++)for(let x=0;x<8;x++)if((x+y)%2===1)board[y][x]='b';for(let y=5;y<8;y++)for(let x=0;x<8;x++)if((x+y)%2===1)board[y][x]='r';turn='r';selected=null;forced=null;done=false;starting=false;mount.querySelector('#checkers-message').textContent='Your turn · select a red piece.';paint()}
    mount.innerHTML=`<div class="game-status"><span>YOU <b>RED</b></span><span id="checkers-message">Your turn · select a red piece.</span><span>ARCADE CPU <b>DARK</b></span></div><div class="game-stage checker-stage"><div class="checkers-board" id="checkers-board" role="grid" aria-label="Checkers board"></div></div><div class="game-control-row"><span class="game-help">Select a red piece, then a highlighted square. Captures are required; reach the far edge to crown a king.</span><button class="game-button" id="checkers-reset">NEW MATCH</button></div>`;
    const host=mount.querySelector('#checkers-board');
    function color(piece){return piece?.toLowerCase()||null}
    function movesFor(side,from=null){const captures=[],steps=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++){const p=board[y][x];if(!p||color(p)!==side)continue;const dirs=p===p.toUpperCase()?[-1,1]:[side==='r'?-1:1];for(const dy of dirs)for(const dx of [-1,1]){const nx=x+dx,ny=y+dy,jx=x+dx*2,jy=y+dy*2;if(nx>=0&&nx<8&&ny>=0&&ny<8&&board[ny][nx]&&color(board[ny][nx])!==side&&jx>=0&&jx<8&&jy>=0&&jy<8&&!board[jy][jx])captures.push({fx:x,fy:y,tx:jx,ty:jy,capture:{x:nx,y:ny}});if(nx>=0&&nx<8&&ny>=0&&ny<8&&!board[ny][nx])steps.push({fx:x,fy:y,tx:nx,ty:ny})}}const eligible=list=>from?list.filter(move=>move.fx===from.x&&move.fy===from.y):list;return captures.length?eligible(captures):eligible(steps)}
    function paint(moves=[]){host.innerHTML='';for(let y=0;y<8;y++)for(let x=0;x<8;x++){const cell=document.createElement('button');cell.type='button';cell.className=`checkers-square ${(x+y)%2?'dark':'light'}`;cell.dataset.x=x;cell.dataset.y=y;const p=board[y][x];if(p){cell.innerHTML=`<span class="checker-piece ${color(p)==='r'?'red-piece':'black-piece'} ${p===p.toUpperCase()?'king':''}">${p===p.toUpperCase()?'♛':''}</span>`}if(selected?.x===x&&selected?.y===y)cell.classList.add('selected');if(moves.some(m=>m.tx===x&&m.ty===y))cell.classList.add('valid-move');host.appendChild(cell)}}
    async function finish(winner){done=true;mount.querySelector('#checkers-message').textContent=winner==='r'?'Victory · board secured.':'Defeat · regroup and try again.';if(databaseMode){if(!data.currentUserId||!verifiedRun){showToast('This match was not verified, so no XP was awarded.');return}try{const backend=await window.VABackendReady,outcome=await backend.finishVerifiedBoardRun('checkers',verifiedRun.runId,{moves:moveLog});showToast(outcome.xp_reward?`+${num(outcome.xp_reward)} XP · Verified Checkers match`: 'Verified Checkers result saved.');try{await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(refreshError){console.warn('Checkers result saved; refresh failed:',refreshError.message)}if(winner==='r')await trackArcadeWin('checkers')}catch(error){showToast(error.message||'Checkers match could not be verified. No XP awarded.')}return}submitMonthlyArcadeScore('checkers',winner==='r'?1:0);award(winner==='r'?100:15,'checkers',{won:winner==='r'});if(winner==='r')trackArcadeWin('checkers')}
    function afterMove(move,side){moveLog.push({side,fx:move.fx,fy:move.fy,tx:move.tx,ty:move.ty});const p=board[move.fy][move.fx];board[move.fy][move.fx]=null;board[move.ty][move.tx]=p;if(move.capture){board[move.capture.y][move.capture.x]=null;if((side==='r'&&move.ty===0)||(side==='b'&&move.ty===7))board[move.ty][move.tx]=side==='r'?'R':'B';return true}if((side==='r'&&move.ty===0)||(side==='b'&&move.ty===7))board[move.ty][move.tx]=side==='r'?'R':'B';return false}
    function checkSide(side){const pieces=board.flat().filter(p=>p&&color(p)===side).length;if(!pieces||!movesFor(side).length){finish(side==='r'?'b':'r');return false}return true}
    function cpuTurn(){if(done)return;let moves=movesFor('b');if(!moves.length){finish('r');return}let move=moves[Math.floor(Math.random()*moves.length)],moreCapture=afterMove(move,'b');while(moreCapture){const follow=movesFor('b',{x:move.tx,y:move.ty});if(!follow.length)break;move=follow[Math.floor(Math.random()*follow.length)];moreCapture=afterMove(move,'b')}if(!checkSide('b'))return;if(!movesFor('r').length){finish('b');return}turn='r';selected=null;forced=null;mount.querySelector('#checkers-message').textContent='Your turn · select a red piece.';paint()}
    host.addEventListener('click',e=>{const cell=e.target.closest('.checkers-square');if(!cell||done||turn!=='r')return;const x=Number(cell.dataset.x),y=Number(cell.dataset.y),p=board[y][x];if(p&&color(p)==='r'&&(!forced||(forced.x===x&&forced.y===y))){selected={x,y};paint(movesFor('r',selected));return}if(!selected)return;const move=movesFor('r',selected).find(m=>m.tx===x&&m.ty===y);if(!move){selected=null;paint();return}const captured=afterMove(move,'r');if(!checkSide('r'))return;if(captured){const follow=movesFor('r',{x:move.tx,y:move.ty});if(follow.some(m=>m.capture)){forced={x:move.tx,y:move.ty};selected=forced;mount.querySelector('#checkers-message').textContent='Continue the capture with the same piece.';paint(follow);return}}turn='b';selected=null;forced=null;mount.querySelector('#checkers-message').textContent='Arcade CPU is moving…';paint();cpuTurn()});
    mount.querySelector('#checkers-reset').addEventListener('click',()=>void fresh());void fresh();
  }


  function arcadeCanvasShell(mount,label,width,height,help,controls) {
    mount.innerHTML='<div class="game-status"><span>'+label+'</span><span id="arcade-status">READY</span><span>SCORE <b id="arcade-score">0</b></span></div><div class="game-stage arcade-canvas-stage"><canvas id="arcade-canvas" class="arcade-canvas" width="'+width+'" height="'+height+'" aria-label="'+label+' game area"></canvas></div><div class="arcade-touch-controls">'+(controls||'')+'</div><div class="game-control-row"><span class="game-help">'+help+'</span><button type="button" class="game-button" id="arcade-reset">RESTART</button></div>';
    return {canvas:mount.querySelector('#arcade-canvas'),ctx:mount.querySelector('#arcade-canvas').getContext('2d'),status:mount.querySelector('#arcade-status'),score:mount.querySelector('#arcade-score'),reset:mount.querySelector('#arcade-reset')};
  }
  function arcadeKeys(handler) {
    gameKeyController=new AbortController();
    window.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','w','a','s','d','W','A','S','D'].includes(event.key)){event.preventDefault();handler(event.key);}}, {signal:gameKeyController.signal});
  }
  function arcadeFinish(ui,game,score,won,progression=1) {
    ui.status.textContent=won?'VICTORY':'RUN OVER';
    submitMonthlyArcadeScore(game,score);
    if(Number(score)>0||won)award(Math.min(40,15+Math.floor(Number(score)/10)),game,{won,progression});
  }
  function renderPacman(mount) {
    const w=570,h=420,cell=30,ui=arcadeCanvasShell(mount,'PAC-MAN // VERIFIED MAZE RUN',w,h,'Use arrows or the direction pad. Server checks every move before awarding XP for a cleared maze.','<button data-arcade-pad="ArrowUp" aria-label="Up">↑</button><button data-arcade-pad="ArrowLeft" aria-label="Left">←</button><button data-arcade-pad="ArrowDown" aria-label="Down">↓</button><button data-arcade-pad="ArrowRight" aria-label="Right">→</button>');
    const ctx=ui.ctx,cols=19,rows=14,walls=new Set(),initialDots=new Set(),colors=['#f05b75','#64dbe0','#d99bff'];
    let player,ghosts,dots,score,ended,dir,moves,verifiedRun,moveCount,starting,submitting,last,accumulator;
    for(let x=0;x<cols;x++){walls.add(x+',0');walls.add(x+','+(rows-1))}
    for(let y=0;y<rows;y++){walls.add('0,'+y);walls.add((cols-1)+','+y)}
    [[5,2,10],[13,2,10],[2,4,6],[12,4,6],[2,9,6],[12,9,6],[7,5,7]].forEach(([x,y,len])=>{for(let n=0;n<len;n++)if(n!==Math.floor(len/2))walls.add((x+n)+','+y)});
    function newDots(){const set=new Set();for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++)if(!walls.has(x+','+y)&&!(x===1&&y===1)&&![[17,1],[17,12],[1,12]].some(([gx,gy])=>gx===x&&gy===y))set.add(x+','+y);return set}
    function moveGhost(g){const dirs=[[0,-1],[0,1],[-1,0],[1,0]],opts=dirs.map(([x,y])=>({x:g.x+x,y:g.y+y})).filter(p=>!walls.has(p.x+','+p.y));opts.sort((a,b)=>Math.abs(a.x-player.x)+Math.abs(a.y-player.y)-(Math.abs(b.x-player.x)+Math.abs(b.y-player.y))||a.y-b.y||a.x-b.x);if(opts.length){g.x=opts[0].x;g.y=opts[0].y}}
    function fresh(){cancelAnimationFrame(arcadeFrame);player={x:1,y:1};ghosts=[[17,1],[17,12],[1,12]].map(([x,y],n)=>({x,y,color:colors[n]}));dots=newDots();score=0;ended=false;dir=null;moves=[];verifiedRun=null;moveCount=0;starting=true;submitting=false;last=0;accumulator=0;ui.status.textContent='CONNECTING TO VERIFIED MAZE…';
      const prepare=async()=>{if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('pacman')}catch(err){showToast(err.message||'Could not start verified Pac-Man. You can play, but this run will not award XP.')}}ui.status.textContent=verifiedRun?'VERIFIED RUN · CLEAR THE MAZE':'LOCAL RUN · XP UNAVAILABLE';starting=false;arcadeFrame=requestAnimationFrame(tick)};void prepare()}
    function finish(won){if(submitting)return;submitting=true;ui.status.textContent='MAZE COMPLETE · VERIFYING…';if(!databaseMode||!data.currentUserId||!verifiedRun){ui.status.textContent='RUN OVER · NO VERIFIED XP';showToast('This Pac-Man run was not server verified. No XP awarded.');return}void(async()=>{try{const backend=await window.VABackendReady,r=await backend.finishVerifiedBoardRun('pacman',verifiedRun.runId,{moves});ui.status.textContent=r.xp_reward?'VERIFIED · +'+r.xp_reward+' XP':'VERIFIED · NO XP';showToast(r.xp_reward?'+30 XP · Verified Pac-Man maze clear':'Pac-Man result verified; XP is awarded for clearing the maze.');await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(err){ui.status.textContent='RESULT NOT VERIFIED';showToast(err.message||'Pac-Man could not be verified; no XP awarded.')}})()}
    function turn(){if(!dir||ended||starting)return;const [dx,dy]=dir,nx=player.x+dx,ny=player.y+dy;moves.push(dir[2]);moveCount++;if(!walls.has(nx+','+ny)){player={x:nx,y:ny};if(dots.delete(nx+','+ny))score++}if(moveCount%5===0)ghosts.forEach(moveGhost);if(ghosts.some(g=>g.x===player.x&&g.y===player.y)){ended=true;ui.status.textContent='CAUGHT BY A GHOST';finish(false)}else if(!dots.size){ended=true;ui.status.textContent='MAZE CLEARED';finish(true)}}
    function draw(){ctx.fillStyle='#080a0d';ctx.fillRect(0,0,w,h);for(const key of walls){const [x,y]=key.split(',').map(Number);ctx.fillStyle='#242c55';ctx.fillRect(x*cell+2,y*cell+2,cell-4,cell-4);ctx.strokeStyle='#505fbc';ctx.strokeRect(x*cell+4,y*cell+4,cell-8,cell-8)}for(const key of dots){const [x,y]=key.split(',').map(Number);ctx.fillStyle='#f6dca1';ctx.beginPath();ctx.arc(x*cell+15,y*cell+15,3,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#ffdc56';ctx.beginPath();ctx.arc(player.x*cell+15,player.y*cell+15,12,.2,Math.PI*1.8);ctx.lineTo(player.x*cell+15,player.y*cell+15);ctx.fill();ghosts.forEach(g=>{ctx.fillStyle=g.color;ctx.beginPath();ctx.arc(g.x*cell+15,g.y*cell+15,11,Math.PI,0);ctx.lineTo(g.x*cell+26,g.y*cell+26);ctx.lineTo(g.x*cell+21,g.y*cell+23);ctx.lineTo(g.x*cell+15,g.y*cell+26);ctx.lineTo(g.x*cell+9,g.y*cell+23);ctx.lineTo(g.x*cell+4,g.y*cell+26);ctx.closePath();ctx.fill()});ui.score.textContent=String(score)}
    function tick(now){if(ended||starting)return;if(last)accumulator+=Math.min(100,now-last);last=now;while(accumulator>=115&&!ended){turn();accumulator-=115}draw();if(!ended)arcadeFrame=requestAnimationFrame(tick)}
    const dirs={ArrowUp:[0,-1,0],ArrowLeft:[-1,0,1],ArrowDown:[0,1,2],ArrowRight:[1,0,3]};
    arcadeKeys(key=>{if(dirs[key])dir=dirs[key]});mount.querySelectorAll('[data-arcade-pad]').forEach(b=>b.addEventListener('click',()=>{dir=dirs[b.dataset.arcadePad]}));ui.reset.addEventListener('click',fresh);fresh()
  }
  
  function renderSpaceInvaders(mount) {
    const ui=arcadeCanvasShell(mount,'SPACE INVADERS // ADVANCING WAVES',640,400,'Move ←/→ or A/D, tap the arrows to step, fire with Space. Formations descend slowly; reinforcements arrive periodically.','<button data-invader="left">←</button><button data-invader="fire">FIRE</button><button data-invader="right">→</button>'),ctx=ui.ctx;let player,shots,enemyShots,enemies,score,ended,last,fireAt,enemyFireAt,reinfAt,move=0,fire=false,wave,lives,direction;
    function addWave(){wave++;direction=1;const rows=Math.min(3+wave,8);for(let y=0;y<rows;y++)for(let x=0;x<10;x++)enemies.push({x:48+x*58,y:38+y*27,live:true});ui.status.textContent='WAVE '+wave+' · '+enemies.filter(e=>e.live).length+' HOSTILES'}
    function fresh(){player={x:320};shots=[];enemyShots=[];enemies=[];score=0;wave=0;lives=3;ended=false;last=0;fireAt=0;enemyFireAt=0;reinfAt=performance.now()+6500;move=0;fire=false;addWave();arcadeFrame=requestAnimationFrame(tick)}
    function tick(now){if(ended)return;const dt=Math.min(32,now-(last||now));last=now;player.x=Math.max(20,Math.min(620,player.x+move*dt*.32));if(fire&&now-fireAt>240){shots.push({x:player.x,y:350});fireAt=now}shots.forEach(s=>s.y-=dt*.5);shots=shots.filter(s=>s.y>0);const alive=enemies.filter(e=>e.live);alive.forEach(e=>{e.x+=direction*dt*(.035+wave*.006);e.y+=dt*(.005+wave*.0007)});if(alive.some(e=>e.x>612||e.x<28)){direction*=-1;alive.forEach(e=>e.y+=11)}if(now>reinfAt){const col=Math.floor(Math.random()*10),x=48+col*58;enemies.push({x,y:24,live:true});reinfAt=now+Math.max(1800,6500-wave*350);ui.status.textContent='REINFORCEMENTS · WAVE '+wave}
      if(now-enemyFireAt>Math.max(420,1150-wave*35)&&alive.length){const shooter=alive[Math.floor(Math.random()*alive.length)];enemyShots.push({x:shooter.x,y:shooter.y+12});enemyFireAt=now}
      enemyShots.forEach(s=>s.y+=dt*(.19+wave*.012));enemyShots=enemyShots.filter(s=>s.y<400);for(const s of enemyShots){if(Math.abs(s.x-player.x)<20&&s.y>340){s.y=410;lives--;ui.status.textContent='HIT · '+lives+' SHIP'+(lives===1?'':'S')+' LEFT';if(lives<=0){ended=true;ui.status.textContent='DEFENSE FAILED';arcadeFinish(ui,'space-invaders',score,false,wave);break}}}
      for(const s of shots){const hit=alive.find(e=>e.live&&Math.abs(e.x-s.x)<18&&Math.abs(e.y-s.y)<15);if(hit){hit.live=false;s.y=-10;score+=10}}
      if(!ended&&alive.some(e=>e.y>325)){ended=true;ui.status.textContent='ALIENS REACHED YOUR LINE';arcadeFinish(ui,'space-invaders',score,false,wave)}
      if(!ended&&!enemies.some(e=>e.live)){addWave();reinfAt=now+4000}
      ctx.fillStyle='#060910';ctx.fillRect(0,0,640,400);ctx.fillStyle='#a6bddb';for(let i=0;i<38;i++)ctx.fillRect((i*97)%640,(i*53)%350,2,2);enemies.filter(e=>e.live).forEach(e=>{ctx.fillStyle='#72d88c';ctx.fillRect(e.x-13,e.y-9,26,16);ctx.fillRect(e.x-19,e.y-3,5,7);ctx.fillRect(e.x+14,e.y-3,5,7);ctx.fillStyle='#0a1012';ctx.fillRect(e.x-7,e.y-4,4,4);ctx.fillRect(e.x+4,e.y-4,4,4)});ctx.fillStyle='#ef4e52';ctx.beginPath();ctx.moveTo(player.x,350);ctx.lineTo(player.x-18,374);ctx.lineTo(player.x+18,374);ctx.fill();ctx.fillStyle='#79e7fb';shots.forEach(s=>ctx.fillRect(s.x-2,s.y-9,4,10));ctx.fillStyle='#ffba69';enemyShots.forEach(s=>ctx.fillRect(s.x-3,s.y-5,6,12));ctx.fillStyle='#ff777a';ctx.font='13px monospace';ctx.fillText('SHIPS '+lives,555,22);ui.score.textContent=String(score);arcadeFrame=requestAnimationFrame(tick)}
    arcadeKeys(key=>{if(['ArrowLeft','a','A'].includes(key))move=-1;if(['ArrowRight','d','D'].includes(key))move=1;if(key===' ')fire=true});window.addEventListener('keyup',e=>{if(['ArrowLeft','ArrowRight','a','A','d','D'].includes(e.key))move=0;if(e.key===' ')fire=false},{signal:gameKeyController.signal});mount.querySelectorAll('[data-invader]').forEach(b=>{b.addEventListener('pointerdown',()=>{if(b.dataset.invader==='fire')fire=true;else move=b.dataset.invader==='left'?-1:1});['pointerup','pointerleave','pointercancel'].forEach(n=>b.addEventListener(n,()=>{if(b.dataset.invader==='fire')fire=false;else move=0}))});ui.reset.addEventListener('click',fresh);fresh();
  }
    function renderDino(mount) {
    const ui=arcadeCanvasShell(mount,'DINO RUN // VERIFIED DISTANCE',640,300,'Jump with Space, ↑, canvas tap or JUMP. The server replays the seeded run before XP and monthly score are saved.','<button data-dino-jump>JUMP</button>'),ctx=ui.ctx;
    let dino,obstacles,frames,nextObstacle,ended,last,accumulator,seedState,verifiedRun,jumpQueued,jumpFrames,starting=false,submitting=false;
    function random(){seedState^=seedState<<13;seedState^=seedState>>>17;seedState^=seedState<<5;return (seedState>>>0)/4294967296}
    function fresh(){
      if(starting)return;
      starting=true;cancelAnimationFrame(arcadeFrame);dino={y:230,vy:0};obstacles=[];frames=0;ended=false;last=0;accumulator=0;jumpQueued=false;jumpFrames=[];verifiedRun=null;submitting=false;
      ui.status.textContent=databaseMode&&data.currentUserId?'CONNECTING TO VERIFIED RUN…':'LOCAL RUN · XP NEEDS SIGN-IN';
      const prepare=async()=>{let seed=0;
        if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('dino');seed=Number(verifiedRun.seed)>>>0}catch(error){showToast(error.message||'Could not start a verified Dino Run. You can still play; this run will not award XP.')}}
        if(!seed){const bytes=new Uint32Array(1);if(window.crypto?.getRandomValues)window.crypto.getRandomValues(bytes);seed=bytes[0]||Math.floor(Math.random()*4294967295)||1}
        seedState=seed>>>0;nextObstacle=55+Math.floor(random()*36);ui.status.textContent=verifiedRun?'VERIFIED RUN · SURVIVE':'LOCAL RUN · XP UNAVAILABLE';starting=false;arcadeFrame=requestAnimationFrame(tick)};
      void prepare();
    }
    function jump(){if(!ended&&!starting)jumpQueued=true}
    function finishRun(){if(submitting)return;submitting=true;ui.status.textContent='RUN OVER · CHECKING RESULT…';
      if(!databaseMode||!data.currentUserId||!verifiedRun){ui.status.textContent='RUN OVER · NO VERIFIED XP';showToast('This Dino Run was not server-verified, so no XP was awarded.');return}
      void (async()=>{try{const backend=await window.VABackendReady;const result=await backend.finishVerifiedBoardRun('dino',verifiedRun.runId,{frames:frames,jumpFrames:jumpFrames});
        ui.status.textContent=result.xp_reward?'VERIFIED · +'+result.xp_reward+' XP':'VERIFIED · NO XP THIS RUN';showToast(result.xp_reward?'+'+result.xp_reward+' XP · Verified Dino Run':'Dino Run verified; this run did not award XP.');
        await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(error){ui.status.textContent='RUN OVER · RESULT NOT VERIFIED';showToast(error.message||'Dino Run result could not be verified. No XP was awarded.')}})();
    }
    function step(){const currentFrame=frames;if(jumpQueued&&dino.y>=229){dino.vy=-12;jumpFrames.push(currentFrame)}jumpQueued=false;
      if(currentFrame===nextObstacle){obstacles.push({x:650,w:18+random()*18,h:26+random()*22});nextObstacle=currentFrame+100+Math.floor(random()*66)}
      const score=currentFrame+1,speed=5+score/5000;dino.vy+=0.62;dino.y=Math.min(230,dino.y+dino.vy);if(dino.y>=230)dino.vy=0;
      for(const obstacle of obstacles)obstacle.x-=speed;obstacles=obstacles.filter(obstacle=>obstacle.x>-40);frames=currentFrame+1;
      if(obstacles.some(obstacle=>obstacle.x<82&&obstacle.x+obstacle.w>50&&dino.y+36>260-obstacle.h)){ended=true;finishRun()}
    }
    function draw(){ctx.fillStyle='#10151c';ctx.fillRect(0,0,640,300);ctx.fillStyle='#27323d';ctx.fillRect(0,260,640,40);ctx.strokeStyle='#75828b';ctx.beginPath();ctx.moveTo(0,260);ctx.lineTo(640,260);ctx.stroke();
      ctx.fillStyle='#65dce0';ctx.fillRect(50,dino.y,32,30);ctx.fillRect(72,dino.y-11,17,18);ctx.fillStyle='#081013';ctx.fillRect(82,dino.y-5,3,3);
      ctx.fillStyle='#6bd283';obstacles.forEach(obstacle=>{ctx.fillRect(obstacle.x,260-obstacle.h,obstacle.w,obstacle.h);ctx.fillRect(obstacle.x-6,260-obstacle.h+7,6,6)});
      ctx.fillStyle='#e5d7ad';ctx.font='14px monospace';ctx.fillText('DISTANCE '+Math.floor(frames/10),470,25);ui.score.textContent=String(Math.floor(frames/10))}
    function tick(now){if(ended||starting)return;if(last)accumulator+=Math.min(100,now-last);last=now;const stepMs=1000/60;let steps=0;
      while(accumulator>=stepMs&&steps<6&&!ended){step();accumulator-=stepMs;steps++}draw();if(!ended)arcadeFrame=requestAnimationFrame(tick)}
    arcadeKeys(key=>{if(key===' '||key==='ArrowUp'||key==='w'||key==='W')jump()});mount.querySelector('[data-dino-jump]').addEventListener('click',jump);ui.canvas.addEventListener('pointerdown',jump);ui.reset.addEventListener('click',fresh);fresh();
  }
  function renderPong(mount) {
    const ui=arcadeCanvasShell(mount,'PONG // SERVER-VERIFIED CPU MATCH',640,360,'Move with W/S or ↑/↓, or use the separated direction buttons. First to 7 points wins; signed-in scores are replayed by the server.','<button data-pong="up" aria-label="Move paddle up">↑</button><button data-pong="down" aria-label="Move paddle down">↓</button>'),ctx=ui.ctx;
    let paddle,ai,ball,score,aiScore,ended,move,frames,inputs,verifiedRun,accumulator,last,starting,submitting;
    function resetBall(direction){ball={x:320,y:180,vx:direction*4,vy:2}}
    function fresh(){
      cancelAnimationFrame(arcadeFrame);paddle=160;ai=160;resetBall(1);score=0;aiScore=0;ended=false;move=0;frames=0;inputs=[];verifiedRun=null;accumulator=0;last=0;starting=true;submitting=false;
      ui.score.textContent='0';ui.status.textContent=databaseMode&&data.currentUserId?'CONNECTING TO VERIFIED MATCH…':'LOCAL MATCH · XP NEEDS SIGN-IN';
      const prepare=async()=>{
        if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('pong')}catch(error){showToast(error.message||'Could not start a verified Pong match. You can still play; this match will not award XP.')}}
        ui.status.textContent=verifiedRun?'VERIFIED MATCH · FIRST TO 7':'LOCAL MATCH · XP UNAVAILABLE';starting=false;arcadeFrame=requestAnimationFrame(tick);
      };
      void prepare();
    }
    function finishRun(){
      if(submitting)return;submitting=true;ui.status.textContent='MATCH OVER · VERIFYING RESULT…';
      if(!databaseMode||!data.currentUserId||!verifiedRun){ui.status.textContent='MATCH OVER · NO VERIFIED XP';showToast('This Pong result was not server-verified, so no XP was awarded.');return}
      void (async()=>{try{
        const backend=await window.VABackendReady,result=await backend.finishVerifiedBoardRun('pong',verifiedRun.runId,{frames,inputs});
        ui.status.textContent=result.xp_reward?'VERIFIED WIN · +'+result.xp_reward+' XP':'VERIFIED MATCH · NO WIN BONUS';
        showToast(result.xp_reward?'+100 XP · Verified Pong win':'Pong match verified; the 100 XP reward is for a win.');
        await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards();
      }catch(error){ui.status.textContent='MATCH OVER · RESULT NOT VERIFIED';showToast(error.message||'Pong result could not be verified. No XP was awarded.')}})();
    }
    function step(){
      inputs.push(move);paddle=Math.max(0,Math.min(320,paddle+move*6));
      const intercept=ball.vx>0?ball.y+ball.vy*((622-ball.x)/Math.max(1,ball.vx))*.55:180;
      const target=Math.max(0,Math.min(320,intercept-20));ai+=Math.max(-7,Math.min(7,target-ai));
      ball.x+=ball.vx;ball.y+=ball.vy;
      if(ball.y<8||ball.y>352)ball.vy*=-1;
      if(ball.vx<0&&ball.x<34&&Math.abs(ball.y-(paddle+20))<28){ball.vx=Math.abs(ball.vx)*1.04;ball.vy+=(ball.y-(paddle+20))*.08}
      if(ball.vx>0&&ball.x>606&&Math.abs(ball.y-(ai+20))<28){ball.vx=-Math.abs(ball.vx)*1.04;ball.vy+=(ball.y-(ai+20))*.08}
      if(ball.x<-8){aiScore++;resetBall(1)}
      if(ball.x>648){score++;resetBall(-1)}
      frames++;
      if(score>=7||aiScore>=7){ended=true;ui.status.textContent=score>=7?'YOU WIN · VERIFYING…':'CPU WINS · VERIFYING…';finishRun()}
    }
    function draw(){
      ctx.fillStyle='#070a0e';ctx.fillRect(0,0,640,360);ctx.setLineDash([8,8]);ctx.strokeStyle='#333a47';ctx.beginPath();ctx.moveTo(320,0);ctx.lineTo(320,360);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#f04b4d';ctx.fillRect(20,paddle,12,40);ctx.fillStyle='#6ad8db';ctx.fillRect(608,ai,12,40);ctx.beginPath();ctx.arc(ball.x,ball.y,7,0,Math.PI*2);ctx.fillStyle='#f6ead0';ctx.fill();
      ctx.fillStyle='#ddd';ctx.font='24px monospace';ctx.fillText(score+'     '+aiScore,285,38);ui.score.textContent=score+':'+aiScore;
    }
    function tick(now){
      if(ended||starting)return;
      if(last)accumulator+=Math.min(100,now-last);last=now;const stepMs=1000/60;let steps=0;
      while(accumulator>=stepMs&&steps<6&&!ended){step();accumulator-=stepMs;steps++}
      draw();if(!ended)arcadeFrame=requestAnimationFrame(tick);
    }
    arcadeKeys(key=>{if(['ArrowUp','w','W'].includes(key))move=-1;if(['ArrowDown','s','S'].includes(key))move=1});
    window.addEventListener('keyup',e=>{if(['ArrowUp','ArrowDown','w','W','s','S'].includes(e.key))move=0},{signal:gameKeyController.signal});
    mount.querySelectorAll('[data-pong]').forEach(button=>{
      button.addEventListener('pointerdown',event=>{event.preventDefault();move=button.dataset.pong==='up'?-1:1});
      ['pointerup','pointerleave','pointercancel'].forEach(type=>button.addEventListener(type,()=>move=0));
    });
    ui.reset.addEventListener('click',fresh);fresh();
  }
  function renderFlappy(mount) {
    const ui=arcadeCanvasShell(mount,'FLAPPY BIRD // VERIFIED FLIGHT',640,360,'Tap, Space, ↑ or FLAP. Server replay verifies every flap before XP and monthly score are saved.','<button data-flap>FLAP</button>'),ctx=ui.ctx;
    let bird,pipes,score,ended,last,accumulator,frames,seedState,verifiedRun,flapQueued,flapFrames,lastFlapFrame=-99,nextPipe,starting=false,submitting=false;
    function random(){seedState^=seedState<<13;seedState^=seedState>>>17;seedState^=seedState<<5;return (seedState>>>0)/4294967296}
    function fresh(){
      if(starting)return;starting=true;cancelAnimationFrame(arcadeFrame);bird={y:180,vy:0};pipes=[];score=0;ended=false;last=0;accumulator=0;frames=0;verifiedRun=null;flapQueued=false;flapFrames=[];lastFlapFrame=-99;submitting=false;nextPipe=87;
      ui.status.textContent=databaseMode&&data.currentUserId?'CONNECTING TO VERIFIED RUN…':'LOCAL RUN · XP NEEDS SIGN-IN';
      const prepare=async()=>{let seed=0;
        if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('flappy-bird');seed=Number(verifiedRun.seed)>>>0}
          catch(error){showToast(error.message||'Could not start a verified Flappy Bird run. You can still play; this run will not award XP.')}}
        if(!seed){const bytes=new Uint32Array(1);if(window.crypto?.getRandomValues)window.crypto.getRandomValues(bytes);seed=bytes[0]||Math.floor(Math.random()*4294967295)||1}
        seedState=seed>>>0;ui.status.textContent=verifiedRun?'VERIFIED RUN · FLY':'LOCAL RUN · XP UNAVAILABLE';starting=false;arcadeFrame=requestAnimationFrame(tick)};
      void prepare();
    }
    function flap(){if(!ended&&!starting)flapQueued=true}
    function finishRun(){
      if(submitting)return;submitting=true;ui.status.textContent='RUN OVER · CHECKING RESULT…';
      if(!databaseMode||!data.currentUserId||!verifiedRun){ui.status.textContent='RUN OVER · NO VERIFIED XP';showToast('This Flappy Bird run was not server-verified, so no XP was awarded.');return}
      void (async()=>{try{const backend=await window.VABackendReady;const result=await backend.finishVerifiedBoardRun('flappy-bird',verifiedRun.runId,{frames:frames,flapFrames:flapFrames});
        ui.status.textContent=result.xp_reward?'VERIFIED · +'+result.xp_reward+' XP':'VERIFIED · NO XP THIS RUN';showToast(result.xp_reward?'+'+result.xp_reward+' XP · Verified Flappy Bird run':'Flappy Bird verified; this run did not award XP.');
        await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(error){ui.status.textContent='RUN OVER · RESULT NOT VERIFIED';showToast(error.message||'Flappy Bird result could not be verified. No XP was awarded.')}})();
    }
    function step(){
      const frame=frames;
      if(flapQueued&&frame-lastFlapFrame>=8){bird.vy=-7.2;flapFrames.push(frame);lastFlapFrame=frame}
      flapQueued=false;bird.vy+=0.36;bird.y+=bird.vy;
      if(frame===nextPipe){pipes.push({x:660,top:50+random()*170,passed:false});nextPipe+=87}
      for(const pipe of pipes)pipe.x-=3.2;
      for(const pipe of pipes)if(!pipe.passed&&pipe.x+52<55){pipe.passed=true;score++}
      const hitPipe=pipes.some(pipe=>pipe.x<75&&pipe.x+52>38&&(bird.y<pipe.top||bird.y>pipe.top+128));
      const hitEdge=bird.y<0||bird.y>360;
      frames=frame+1;if(hitPipe||hitEdge){ended=true;finishRun()}
    }
    function draw(){
      ctx.fillStyle='#091018';ctx.fillRect(0,0,640,360);ctx.fillStyle='#14263c';for(let i=0;i<12;i++)ctx.fillRect((i*83-(frames/2)%83),40+(i*47)%170,45,2);
      ctx.fillStyle='#6bd283';pipes.forEach(pipe=>{ctx.fillRect(pipe.x,0,52,pipe.top);ctx.fillRect(pipe.x-5,pipe.top-14,62,14);ctx.fillRect(pipe.x,pipe.top+128,52,360);ctx.fillRect(pipe.x-5,pipe.top+128,62,14)});
      ctx.fillStyle='#f7d76a';ctx.beginPath();ctx.ellipse(58,bird.y,15,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ff804b';ctx.beginPath();ctx.moveTo(70,bird.y);ctx.lineTo(84,bird.y+4);ctx.lineTo(70,bird.y+8);ctx.fill();
      ctx.fillStyle='#fff';ctx.font='22px monospace';ctx.fillText('PIPES '+score,18,30);ui.score.textContent=String(score);if(ended)ctx.fillText('GAME OVER',270,190)
    }
    function tick(now){if(ended||starting)return;if(last)accumulator+=Math.min(100,now-last);last=now;const stepMs=1000/60;let steps=0;
      while(accumulator>=stepMs&&steps<6&&!ended){step();accumulator-=stepMs;steps++}draw();if(!ended)arcadeFrame=requestAnimationFrame(tick)}
    arcadeKeys(key=>{if(key===' '||key==='ArrowUp'||key==='w'||key==='W')flap()});
    ui.canvas.addEventListener('pointerdown',flap);mount.querySelector('[data-flap]').addEventListener('click',flap);ui.reset.addEventListener('click',fresh);fresh();
  }
  function renderBreakout(mount) {
    const ui=arcadeCanvasShell(mount,'BREAKOUT // VERIFIED DESCENDING WALL',640,360,'Move with ←/→ or A/D, or use the separated direction buttons. Clear bricks and survive each descending wave; signed-in runs are replayed by the server.','<button data-breakout="left" aria-label="Move paddle left">←</button><button data-breakout="right" aria-label="Move paddle right">→</button>'),ctx=ui.ctx;
    let paddle,ball,bricks,score,ended,move,frames,inputs,verifiedRun,accumulator,last,rowCount,nextDropFrame,starting,submitting;
    const colors=['#f04b4d','#f0a34b','#e9d65d','#65d589','#65cde1'];
    function addBrickRow(y,color=colors[rowCount%colors.length]){for(let c=0;c<11;c++)bricks.push({x:28+c*53,y,alive:true,color});rowCount++}
    function fresh(){
      cancelAnimationFrame(arcadeFrame);paddle=280;ball={x:320,y:320,vx:3.5,vy:-4};bricks=[];rowCount=0;
      for(let r=0;r<5;r++)addBrickRow(35+r*24,colors[r]);
      score=0;ended=false;move=0;frames=0;inputs=[];verifiedRun=null;accumulator=0;last=0;nextDropFrame=60;starting=true;submitting=false;
      ui.score.textContent='0';ui.status.textContent=databaseMode&&data.currentUserId?'CONNECTING TO VERIFIED RUN…':'LOCAL RUN · XP NEEDS SIGN-IN';
      const prepare=async()=>{if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('breakout')}catch(error){showToast(error.message||'Could not start a verified Breakout run. You can still play; this run will not award XP.')}}
        ui.status.textContent=verifiedRun?'VERIFIED RUN · THE WALL DESCENDS':'LOCAL RUN · XP UNAVAILABLE';starting=false;arcadeFrame=requestAnimationFrame(tick)};
      void prepare();
    }
    function finishRun(won){
      if(submitting)return;submitting=true;ui.status.textContent='RUN OVER · VERIFYING WAVES…';
      if(!databaseMode||!data.currentUserId||!verifiedRun){ui.status.textContent='RUN OVER · NO VERIFIED XP';showToast('This Breakout run was not server-verified, so no XP was awarded.');return}
      void (async()=>{try{const backend=await window.VABackendReady,result=await backend.finishVerifiedBoardRun('breakout',verifiedRun.runId,{frames,inputs});
        ui.status.textContent=result.xp_reward?'VERIFIED · +'+result.xp_reward+' XP':'VERIFIED · NO REWARD';
        showToast(result.xp_reward?'+'+result.xp_reward+' XP · Verified Breakout waves':'Breakout run verified; play longer to earn wave XP.');
        await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(error){ui.status.textContent='RUN OVER · RESULT NOT VERIFIED';showToast(error.message||'Breakout result could not be verified. No XP was awarded.')}})();
    }
    function step(){
      inputs.push(move);paddle=Math.max(0,Math.min(560,paddle+move*7));ball.x+=ball.vx;ball.y+=ball.vy;
      if(ball.x<7||ball.x>633)ball.vx*=-1;
      if(ball.y<7)ball.vy=Math.abs(ball.vy);
      if(ball.y>330&&ball.y<350&&ball.x>paddle&&ball.x<paddle+80){ball.vy=-Math.abs(ball.vy);ball.vx=((ball.x-(paddle+40))/40)*5}
      for(const brick of bricks){if(brick.alive&&ball.x+7>brick.x&&ball.x-7<brick.x+45&&ball.y+7>brick.y&&ball.y-7<brick.y+16){brick.alive=false;ball.vy*=-1;score+=10;break}}
      frames++;
      if(bricks.every(brick=>!brick.alive)){ended=true;ui.status.textContent='WALL CLEARED · VERIFYING…';finishRun(true);return}
      if(frames>=nextDropFrame){
        bricks.filter(brick=>brick.alive).forEach(brick=>brick.y+=15);addBrickRow(12);nextDropFrame+=60;
        if(bricks.some(brick=>brick.alive&&brick.y+16>=326)){ended=true;ui.status.textContent='THE BRICKS REACHED YOUR PADDLE · VERIFYING…';finishRun(false)}
      }
    }
    function draw(){
      ctx.fillStyle='#080b10';ctx.fillRect(0,0,640,360);
      bricks.filter(brick=>brick.alive).forEach(brick=>{ctx.fillStyle=brick.color;ctx.fillRect(brick.x,brick.y,45,16);ctx.strokeStyle='#111';ctx.strokeRect(brick.x,brick.y,45,16)});
      ctx.fillStyle='#e8ecf4';ctx.fillRect(paddle,338,80,9);ctx.beginPath();ctx.arc(ball.x,ball.y,7,0,Math.PI*2);ctx.fillStyle='#f8d88b';ctx.fill();
      ui.score.textContent=String(score);if(ended)ctx.fillText('RUN OVER',272,195);
    }
    function tick(now){
      if(ended||starting)return;if(last)accumulator+=Math.min(100,now-last);last=now;const stepMs=1000/60;let steps=0;
      while(accumulator>=stepMs&&steps<6&&!ended){step();accumulator-=stepMs;steps++}
      draw();if(!ended)arcadeFrame=requestAnimationFrame(tick);
    }
    arcadeKeys(key=>{if(['ArrowLeft','a','A'].includes(key))move=-1;if(['ArrowRight','d','D'].includes(key))move=1});
    window.addEventListener('keyup',event=>{if(['ArrowLeft','ArrowRight','a','A','d','D'].includes(event.key))move=0},{signal:gameKeyController.signal});
    mount.querySelectorAll('[data-breakout]').forEach(button=>{
      button.addEventListener('pointerdown',event=>{event.preventDefault();move=button.dataset.breakout==='left'?-1:1});
      ['pointerup','pointerleave','pointercancel'].forEach(type=>button.addEventListener(type,()=>move=0));
    });
    ui.reset.addEventListener('click',fresh);fresh();
  }
  
  function renderChess(mount) {
    const ui={};mount.innerHTML='<div class="game-status"><span>YOU VS ARCADE CPU</span><span id="chess-status">WHITE TO MOVE</span><span>STANDARD RULES</span></div><div class="game-stage chess-stage"><div id="chess-board" class="chess-board" role="grid" aria-label="Chess board"></div></div><div class="game-control-row"><span class="game-help">Select a piece and a highlighted legal square. Castling and en passant are enabled; pawns promote to queens.</span><button type="button" class="game-button" id="chess-reset">NEW GAME</button></div>';
    const host=mount.querySelector('#chess-board'),status=mount.querySelector('#chess-status');let board,turn,selected,legal,ep,castle,done=false,verifiedRun=null,moveLog=[],starting=false;
    const icon={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
    function color(p){return p?(p===p.toUpperCase()?'w':'b'):null}
    function inside(x,y){return x>=0&&x<8&&y>=0&&y<8}
    function attacked(x,y,by){for(let yy=0;yy<8;yy++)for(let xx=0;xx<8;xx++){const p=board[yy][xx];if(!p||color(p)!==by)continue;const dx=x-xx,dy=y-yy,t=p.toLowerCase();if(t==='p'&&Math.abs(dx)===1&&dy===(by==='w'?-1:1))return true;if(t==='n'&&Math.abs(dx)*Math.abs(dy)===2)return true;if(t==='k'&&Math.max(Math.abs(dx),Math.abs(dy))===1)return true;if(['b','r','q'].includes(t)){const diagonal=Math.abs(dx)===Math.abs(dy),straight=dx===0||dy===0;if((t==='b'&&!diagonal)||(t==='r'&&!straight)||(t==='q'&&!diagonal&&!straight))continue;const sx=Math.sign(dx),sy=Math.sign(dy);let cx=xx+sx,cy=yy+sy,blocked=false;while(cx!==x||cy!==y){if(board[cy][cx]){blocked=true;break}cx+=sx;cy+=sy}if(!blocked)return true}}return false}
    function inCheck(side){const king=side==='w'?'K':'k';for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(board[y][x]===king)return attacked(x,y,side==='w'?'b':'w');return true}
    function pseudo(x,y){const p=board[y][x],side=color(p),t=p.toLowerCase(),out=[],add=(tx,ty,extra={})=>{if(inside(tx,ty)&&color(board[ty][tx])!==side)out.push({x:tx,y:ty,...extra})};if(t==='p'){const d=side==='w'?-1:1,start=side==='w'?6:1;if(inside(x,y+d)&&!board[y+d][x]){add(x,y+d);if(y===start&&!board[y+2*d][x])add(x,y+2*d,{double:true})}for(const dx of [-1,1]){if(inside(x+dx,y+d)&&(color(board[y+d][x+dx])&&color(board[y+d][x+dx])!==side))add(x+dx,y+d);if(ep&&ep.x===x+dx&&ep.y===y+d)out.push({x:x+dx,y:y+d,ep:true})}}else if(t==='n'){[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].forEach(([dx,dy])=>add(x+dx,y+dy))}else if(t==='k'){for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(dx||dy)add(x+dx,y+dy);const row=side==='w'?7:0,opp=side==='w'?'b':'w';if(y===row&&x===4&&!inCheck(side)){for(const wing of ['K','Q'])if(castle[side+wing]){const spaces=wing==='K'?[5,6]:[1,2,3],through=wing==='K'?[5,6]:[3,2];if(spaces.every(cx=>!board[row][cx])&&through.every(cx=>!attacked(cx,row,opp)))out.push({x:wing==='K'?6:2,y:row,castle:wing})}}}else{const dirs=[];if(t==='b'||t==='q')dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);if(t==='r'||t==='q')dirs.push([1,0],[-1,0],[0,1],[0,-1]);for(const [dx,dy] of dirs){let tx=x+dx,ty=y+dy;while(inside(tx,ty)){if(color(board[ty][tx])===side)break;out.push({x:tx,y:ty});if(board[ty][tx])break;tx+=dx;ty+=dy}}}return out}
    function apply(fromX,fromY,m){const moving=board[fromY][fromX],captured=board[m.y][m.x];board[fromY][fromX]=null;if(m.ep)board[fromY+(color(moving)==='w'?1:-1)][m.x]=null;if(m.castle){const row=fromY;if(m.castle==='K'){board[row][5]=board[row][7];board[row][7]=null}else{board[row][3]=board[row][0];board[row][0]=null}}board[m.y][m.x]=(moving.toLowerCase()==='p'&&(m.y===0||m.y===7))?(color(moving)==='w'?'Q':'q'):moving;const oldEp=ep;ep=m.double?{x:fromX,y:fromY+(color(moving)==='w'?-1:1)}:null;if(moving==='K'){castle.wK=castle.wQ=false}if(moving==='k'){castle.bK=castle.bQ=false}if(moving==='R'&&fromX===0&&fromY===7)castle.wQ=false;if(moving==='R'&&fromX===7&&fromY===7)castle.wK=false;if(moving==='r'&&fromX===0&&fromY===0)castle.bQ=false;if(moving==='r'&&fromX===7&&fromY===0)castle.bK=false;if(m.x===0&&m.y===7)castle.wQ=false;if(m.x===7&&m.y===7)castle.wK=false;if(m.x===0&&m.y===0)castle.bQ=false;if(m.x===7&&m.y===0)castle.bK=false;return {moving,captured,oldEp}}
    function legalMoves(x,y){const p=board[y][x],side=color(p);return pseudo(x,y).filter(m=>{const snap=board.map(row=>row.slice()),ep0=ep,castle0={...castle};apply(x,y,m);const safe=!inCheck(side);board=snap;ep=ep0;castle=castle0;return safe})}
    function allMoves(side){const out=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(color(board[y][x])===side)for(const m of legalMoves(x,y))out.push({x,y,m});return out}
    function paint(){host.innerHTML='';const available=new Set(legal.map(m=>m.x+','+m.y));for(let y=0;y<8;y++)for(let x=0;x<8;x++){const b=document.createElement('button');b.type='button';b.className='chess-square '+((x+y)%2?'dark':'light');b.dataset.x=x;b.dataset.y=y;b.setAttribute('aria-label',(board[y][x]?board[y][x]+' ':'')+'rank '+(8-y)+' file '+String.fromCharCode(97+x));if(selected&&selected.x===x&&selected.y===y)b.classList.add('selected');if(available.has(x+','+y))b.classList.add('valid-move');b.textContent=icon[board[y][x]]||'';host.appendChild(b)}}
    async function finish(outcome){done=true;status.textContent=outcome==='w'?'YOU WIN · CHECKMATE':outcome==='b'?'ARCADE CPU WINS · CHECKMATE':'DRAW · STALEMATE';if(databaseMode){if(!data.currentUserId||!verifiedRun){showToast('This Chess match was not verified, so no XP was awarded.');return}try{const backend=await window.VABackendReady,result=await backend.finishVerifiedBoardRun('chess',verifiedRun.runId,{moves:moveLog});showToast(result.xp_reward?'+100 XP · Verified Chess victory':'Verified Chess result saved.');try{await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(refreshError){console.warn('Chess result saved; refresh failed:',refreshError.message)}if(outcome==='w')await trackArcadeWin('chess')}catch(error){showToast(error.message||'Chess match could not be verified. No XP awarded.')}return}submitMonthlyArcadeScore('chess',outcome==='w'?1:0);if(outcome==='w'){award(100,'chess',{won:true});trackArcadeWin('chess')}}function evaluate(){const side=turn,opts=allMoves(side),check=inCheck(side);if(!opts.length){const result=check?(side==='w'?'b':'w'):'draw';void finish(result);return}status.textContent=(side==='w'?'WHITE':'BLACK')+' TO MOVE'+(check?' · CHECK':'')}
    function cpuMove(){if(done||turn!=='b')return;status.textContent='ARCADE CPU THINKING…';const timer=setTimeout(()=>{if(done||turn!=='b')return;const moves=allMoves('b');if(!moves.length){evaluate();paint();return}const value={p:1,n:3,b:3,r:5,q:9,k:100};const ranked=moves.map(item=>{const captured=board[item.m.y][item.m.x],points=captured?value[captured.toLowerCase()]||0:item.m.ep?1:0;return {...item,points}}).sort((x,y)=>y.points-x.points);const choice=ranked[Math.floor(Math.random()*Math.min(4,ranked.length))];moveLog.push({side:'b',fromX:choice.x,fromY:choice.y,toX:choice.m.x,toY:choice.m.y});apply(choice.x,choice.y,choice.m);turn='w';selected=null;legal=[];evaluate();paint();},280);gameTimeouts.push(timer)}
    async function fresh(){if(starting)return;starting=true;done=true;verifiedRun=null;moveLog=[];gameTimeouts.forEach(clearTimeout);gameTimeouts=[];if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('chess')}catch(error){showToast(error.message||'Server verification is unavailable. This Chess match will not award XP.')}}board=['rnbqkbnr','pppppppp','........','........','........','........','PPPPPPPP','RNBQKBNR'].map(row=>row.split('').map(p=>p==='.'?null:p));turn='w';selected=null;legal=[];ep=null;castle={wK:true,wQ:true,bK:true,bQ:true};done=false;starting=false;evaluate();paint()}
    host.addEventListener('click',e=>{const cell=e.target.closest('.chess-square');if(!cell||done)return;const x=Number(cell.dataset.x),y=Number(cell.dataset.y),p=board[y][x];if(selected){const move=legal.find(m=>m.x===x&&m.y===y);if(move){moveLog.push({side:turn,fromX:selected.x,fromY:selected.y,toX:x,toY:y});apply(selected.x,selected.y,move);turn=turn==='w'?'b':'w';selected=null;legal=[];evaluate();paint();if(!done&&turn==='b')cpuMove();return}}if(turn!=='w')return;if(color(p)===turn){selected={x,y};legal=legalMoves(x,y);paint()}else{selected=null;legal=[];paint()}});
    mount.querySelector('#chess-reset').addEventListener('click',()=>void fresh());void fresh();
  }
  function renderNoughts(mount) {
    let cells,done=true,verifiedRun=null,playerMoves=[];
    mount.innerHTML=`<div class="game-status"><span>YOU <b>X</b></span><span id="noughts-message">Your move · X starts.</span><span>ARCADE CPU <b>O</b></span></div><div class="game-stage noughts-stage"><div class="noughts-board" id="noughts-board" role="grid" aria-label="Noughts and Crosses board"></div></div><div class="game-control-row"><span class="game-help">Line up three symbols before the CPU does.</span><button class="game-button" id="noughts-reset">NEW ROUND</button></div>`;
    const host=mount.querySelector('#noughts-board');
    function winner(board){for(const line of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]])if(board[line[0]]&&board[line[0]]===board[line[1]]&&board[line[1]]===board[line[2]])return board[line[0]];return board.every(Boolean)?'draw':null}
    function score(board,maximizing,depth){const result=winner(board);if(result==='O')return 10-depth;if(result==='X')return depth-10;if(result==='draw')return 0;const vals=[];for(let i=0;i<9;i++)if(!board[i]){board[i]=maximizing?'O':'X';vals.push(score(board,!maximizing,depth+1));board[i]=null}return maximizing?Math.max(...vals):Math.min(...vals)}
    function cpuMove(){let best=-Infinity,move=-1;for(let i=0;i<9;i++)if(!cells[i]){cells[i]='O';const value=score(cells,false,0);cells[i]=null;if(value>best){best=value;move=i}}if(move>=0)cells[move]='O';settle()}
    async function saveResult(result){
      if(databaseMode){if(!data.currentUserId||!verifiedRun){showToast('This round was not verified, so it did not award XP.');return}
        try{const backend=await window.VABackendReady,outcome=await backend.finishVerifiedBoardRun('noughts',verifiedRun.runId,{moves:playerMoves});showToast(outcome.xp_reward?'+15 XP · Verified Noughts & Crosses round':'Verified Noughts & Crosses round saved.');try{await refreshBackendWallet(backend,false,true);await refreshMonthlyArcadeBoards()}catch(refreshError){console.warn('Noughts result saved; refresh failed:',refreshError.message)}}
        catch(error){showToast(error.message||'Round could not be verified. No XP awarded.')}return}
      submitMonthlyArcadeScore('noughts',result==='X'?1:0);award(15,'noughts',{won:result==='X'});
    }
    function settle(){const result=winner(cells);paint();if(result){done=true;mount.querySelector('#noughts-message').textContent=result==='X'?'Victory · three in a row!':result==='O'?'CPU wins · run it back.':'Draw · perfectly matched.';void saveResult(result);return}mount.querySelector('#noughts-message').textContent='Your move · X starts.'}
    function paint(){host.innerHTML=cells.map((value,i)=>`<button class="noughts-cell ${value==='X'?'x-mark':value==='O'?'o-mark':''}" data-cell="${i}" aria-label="Cell ${i+1}${value?`, ${value}`:''}" ${value||done?'disabled':''}>${value||''}</button>`).join('')}
    async function fresh(){done=true;verifiedRun=null;playerMoves=[];gameTimeouts.forEach(clearTimeout);gameTimeouts=[];
      if(databaseMode&&data.currentUserId){try{const backend=await window.VABackendReady;verifiedRun=await backend.startVerifiedBoardRun('noughts')}catch(error){showToast(error.message||'Server verification is unavailable. This round will not award XP.')}}
      cells=Array(9).fill(null);done=false;paint();mount.querySelector('#noughts-message').textContent='Your move · X starts.'}
    host.addEventListener('click',e=>{const cell=e.target.closest('[data-cell]');if(!cell||done)return;const index=Number(cell.dataset.cell);if(cells[index])return;cells[index]='X';playerMoves.push(index);if(winner(cells)){settle();return}mount.querySelector('#noughts-message').textContent='Arcade CPU is thinking…';paint();const timer=setTimeout(()=>{if(!document.getElementById('game-backdrop').classList.contains('open'))return;cpuMove()},250);gameTimeouts.push(timer)});
    mount.querySelector('#noughts-reset').addEventListener('click',()=>void fresh());void fresh();
  }

  document.querySelectorAll('.filter-chip:not([data-arcade-filter])').forEach(chip=>chip.addEventListener('click',()=>{if(chip.closest('.filter-tabs')){chip.parentElement.querySelectorAll('.filter-chip').forEach(c=>c.classList.remove('selected'));chip.classList.add('selected');showToast(`${chip.textContent.trim()} leaderboard filter selected.`)}}));
  document.getElementById('page-arcade').insertAdjacentHTML('beforeend', `<div class="challenge-schedule"><article><span class="eyebrow">WEEKLY CHALLENGE</span><h3>Squad score <b>+250 XP</b></h3><p>Team up and push your combined arcade score.</p><span class="schedule-state">PREVIEW · CONNECT ACCOUNTS LATER</span></article><article><span class="eyebrow">MONTHLY COMPETITION</span><h3>Arcade champion <b>SEASON 01</b></h3><p>Monthly leaderboard, achievements and faction bragging rights.</p><span class="schedule-state">PREVIEW · NO LIVE RANKINGS YET</span></article></div>`);
  const defaultFeaturedVideos=[
    {platform:'youtube',url:'https://www.youtube.com/shorts/ukF2TKhRzaE',title:'Sir The House Seems To Be On Firee · KCD2'},
    {platform:'youtube',url:'https://www.youtube.com/shorts/O5mxZLtMi6U',title:'Swtor Autistc Monke Funny P2'},
    {platform:'youtube',url:'https://www.youtube.com/shorts/B_Q8pVnQmUk',title:'CK3 AGOT Plagues'},
    {platform:'youtube',url:'https://www.youtube.com/shorts/EmNNSrL0Eew',title:'Cliffhanger · KCD2'},
    {platform:'youtube',url:'https://www.youtube.com/shorts/ikOD4lEnlUI',title:"I don't like you're Face!!"},
    {platform:'youtube',url:'https://www.youtube.com/shorts/0TZ1jnQT58o',title:"KCD Yhh Don't ask me to pronounce this"}
  ];
  async function refreshCreatorFeed(){
    if(!databaseMode||creatorFeedLoading)return;
    creatorFeedLoading=true;
    try{
      const backend=await window.VABackendReady;
      const feed=await backend.creatorFeed();
      creatorFeedData={ready:true,channels:feed?.channels||{},videos:Array.isArray(feed?.videos)?feed.videos:[],updatedAt:feed?.updatedAt||null};
    }catch(error){
      creatorFeedData={...creatorFeedData,ready:true,errors:['feed-unavailable']};
      console.warn('Creator feed could not refresh:',error.message);
    }finally{
      creatorFeedLoading=false;
      renderHomeCreatorClips();
      renderCreatorFeed();
    }
  }
  function renderHomeCreatorClips() {
    const host=document.getElementById('home-creator-clips');if(!host)return;
    const source=creatorFeedData.videos.length?creatorFeedData.videos:Array.isArray(siteConfiguration.featuredVideos)&&siteConfiguration.featuredVideos.length?siteConfiguration.featuredVideos:defaultFeaturedVideos;
    const clips=source.map(item=>{const video=parseCreatorVideo(item.url);return video?{...video,title:String(item.title||'Volks Arcade creator clip').slice(0,80)}:null;}).filter(Boolean).slice(0,3);
    host.innerHTML=clips.map((clip,index)=>clip.platform==='youtube'?`<button class="home-clip-tile" type="button" data-go="content" aria-label="Open Content to watch ${esc(clip.title)}"><img src="https://i.ytimg.com/vi/${clip.id}/mqdefault.jpg" alt="" loading="lazy"><span class="home-clip-play">▶</span><small>YT · ${String(index+1).padStart(2,'0')}</small></button>`:`<button class="home-clip-tile home-clip-tiktok" type="button" data-go="content" aria-label="Open Content to watch TikTok clips"><span>♪</span><small>TIKTOK · ${String(index+1).padStart(2,'0')}</small></button>`).join('')||'<div class="home-clip-empty">New clips will appear here.</div>';
  }
  function parseCreatorVideo(raw){
    try{const url=new URL(String(raw||'').trim());if(url.protocol!=='https:')return null;const host=url.hostname.toLowerCase();if(host==='youtu.be'||host.endsWith('youtube.com')){const id=host==='youtu.be'?url.pathname.split('/').filter(Boolean)[0]:(url.searchParams.get('v')||url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1]);return id&&/^[\w-]{11}$/.test(id)?{platform:'youtube',url:`https://www.youtube.com/watch?v=${id}`,id}:null;}if(host==='tiktok.com'||host.endsWith('.tiktok.com')){const match=url.pathname.match(/\/@[\w.-]+\/video\/(\d+)/);return match?{platform:'tiktok',url:`https://www.tiktok.com${url.pathname}`,id:match[1]}:null;}}catch{}return null;
  }
  function applySiteConfiguration(){
    const status=siteConfiguration.status==='maintenance'?'maintenance':'online',label=document.getElementById('system-status-label'),statusBox=document.getElementById('site-status'),side=document.getElementById('sidebar-site-status'),sideCopy=document.getElementById('sidebar-status-copy'),mark=document.getElementById('sidebar-status-mark'),notice=document.getElementById('site-status-notice');
    if(label)label.textContent=status==='maintenance'?'SYSTEM UNDER MAINTENANCE':'SYSTEM ONLINE';
    statusBox?.classList.toggle('maintenance',status==='maintenance');side?.classList.toggle('maintenance',status==='maintenance');if(sideCopy)sideCopy.textContent=status==='maintenance'?'Under maintenance':'System online';if(mark)mark.textContent=status==='maintenance'?'!':'●';
    if(notice){const message=String(siteConfiguration.statusMessage||'').trim();notice.hidden=status==='online'&&!message;notice.textContent=message||(status==='maintenance'?'Some features are temporarily unavailable while maintenance is in progress.':'');notice.classList.toggle('maintenance',status==='maintenance');}
    const name=String(siteConfiguration.siteTitle||'VOLKS ARCADE').slice(0,40),tagline=String(siteConfiguration.tagline||'PLAY · CONNECT · CREATE').slice(0,80);document.title=`${name} — ${tagline}`;const brand=document.querySelector('.brand-copy b'),taglineEl=document.querySelector('.brand-copy small');if(brand)brand.textContent=name;if(taglineEl)taglineEl.textContent=tagline;
    for(const button of document.querySelectorAll('.nav-item[data-route]')){const under=Boolean(siteConfiguration.maintenance?.[button.dataset.route]||status==='maintenance'&&!['home','admin'].includes(button.dataset.route));button.classList.toggle('route-maintenance',under);button.setAttribute('aria-disabled',String(under));button.title=under?'Temporarily under maintenance':'';}
  }
  function renderOwnerControls(){
    const form=document.getElementById('owner-site-form');if(!form||currentStaffRole()!=='Owner')return;
    const settings=siteConfiguration,values={siteTitle:settings.siteTitle||'VOLKS ARCADE',tagline:settings.tagline||'PLAY · CONNECT · CREATE',status:settings.status==='maintenance'?'maintenance':'online',statusMessage:settings.statusMessage||''};
    for(const [key,value] of Object.entries(values)){const input=form.elements.namedItem(key);if(input)input.value=value;}
    const maintenance=settings.maintenance||{};form.querySelectorAll('[name="maintenance"]').forEach(input=>{input.checked=Boolean(maintenance[input.value]);});
    const broadcasts=settings.broadcasts||{};form.querySelectorAll('[name="broadcast"]').forEach(input=>input.checked=Boolean(broadcasts[input.value]));
    const videos=Array.isArray(settings.featuredVideos)&&settings.featuredVideos.length?settings.featuredVideos:defaultFeaturedVideos;
    form.elements.namedItem('youtubeVideos').value=videos.filter(item=>item.platform==='youtube').map(item=>item.url).join('\n');form.elements.namedItem('tiktokVideos').value=videos.filter(item=>item.platform==='tiktok').map(item=>item.url).join('\n');
  }
  async function refreshSiteConfiguration(){if(!databaseMode||siteConfigurationLoading)return;siteConfigurationLoading=true;try{const backend=await window.VABackendReady,row=await backend.siteSettings();siteConfiguration={...siteConfiguration,...(row.settings||{})};applySiteConfiguration();renderCreatorFeed();renderOwnerControls();}catch(error){console.warn('Public site settings could not load:',error.message);}finally{siteConfigurationLoading=false;}}
  function renderCreatorFeed(){
    const host=document.getElementById('creator-feed-hub');if(!host)return;
    const platforms=[
      {key:'tiktok',name:'TikTok',url:'https://www.tiktok.com/@volksarcade',icon:'tiktok'},
      {key:'twitch',name:'Twitch',url:'https://www.twitch.tv/volksarcade',icon:'twitch'},
      {key:'kick',name:'Kick',url:'https://kick.com/volksarcade',icon:'kick'},
      {key:'youtube',name:'YouTube',url:'https://www.youtube.com/@VolksArcade',icon:'youtube'}
    ];
    const live=platforms.filter(item=>creatorFeedData.channels?.[item.key]?.isLive===true);
    const checkable=['twitch','kick'],checked=checkable.filter(key=>creatorFeedData.channels?.[key]?.liveCheck),unchecked=checkable.filter(key=>!creatorFeedData.channels?.[key]?.liveCheck);
    const liveStrip=document.getElementById('content-live-now'),feature=document.querySelector('#page-content .content-feature');
    let statusStrip=liveStrip;
    if(!statusStrip&&feature){statusStrip=document.createElement('div');statusStrip.id='content-live-now';statusStrip.className='content-live-now';feature.querySelector('.content-feature-copy')?.insertBefore(statusStrip,feature.querySelector('.content-feature-copy .content-tags'));}
    const fallbackMessage=!creatorFeedData.ready?'Checking live channels…':checked.length===2?'No live streams detected on Twitch or Kick':checked.length?checked.map(key=>key==='twitch'?'Twitch':'Kick').join(' + ')+' connected · '+unchecked.map(key=>key==='twitch'?'Twitch':'Kick').join(' + ')+' sync needs setup':'Live status checks need setup';
    if(statusStrip){const liveMarkup=live.length?'<span class="live-pill"><i></i> LIVE NOW</span>'+live.map(item=>'<a href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer"><b>'+esc(item.name)+'</b><span>WATCH ↗</span></a>').join(''):'<span class="offline-dot"></span><span class="content-live-offline">'+esc(fallbackMessage)+'</span>';statusStrip.innerHTML=liveMarkup;}

    const livePlayers=live.filter(item=>['twitch','kick'].includes(item.key)).map(item=>{
      const src=item.key==='twitch'?`https://player.twitch.tv/?channel=volksarcade&parent=${encodeURIComponent(location.hostname)}&autoplay=false`:'https://player.kick.com/volksarcade?autoplay=false&muted=true';
      return `<article class="broadcast-player-card"><div class="broadcast-player-head"><span class="live-pill"><i></i> LIVE NOW · AUTO DETECTED</span><b>${item.name}</b><a href="${item.url}" target="_blank" rel="noopener noreferrer">OPEN CHANNEL ↗</a></div><iframe src="${src}" title="Volks Arcade live on ${item.name}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></article>`;
    }).join('');
    const configuredVideos=Array.isArray(siteConfiguration.featuredVideos)?siteConfiguration.featuredVideos:[];
    const featured=creatorFeedData.videos.length?[...creatorFeedData.videos,...configuredVideos.filter(item=>item.platform==='tiktok')]:configuredVideos.length?configuredVideos:defaultFeaturedVideos;
    const videos=featured.map(item=>{const parsed=parseCreatorVideo(item.url);return parsed?{...parsed,title:String(item.title||'Volks Arcade video').slice(0,100)}:null;}).filter(Boolean);
    const youtubeItems=videos.filter(item=>item.platform==='youtube');
    const tiktokItems=videos.filter(item=>item.platform==='tiktok');
    const youtubeList=youtubeItems.map((item,index)=>`<a class="creator-youtube-item" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="Watch ${esc(item.title)} on YouTube"><span class="creator-youtube-thumb"><img src="https://img.youtube.com/vi/${esc(item.id)}/hqdefault.jpg" alt="" loading="lazy"><i aria-hidden="true">▶</i></span><span class="creator-youtube-copy"><small>${item.source==='youtube-rss'?'LATEST UPLOAD':'FEATURED'} · YOUTUBE${item.publishedAt?' · '+new Date(item.publishedAt).toLocaleDateString('en-GB'):''}</small><b>${esc(item.title)}</b><em>Watch clip ↗</em></span></a>`).join('');
    const tiktokCards=tiktokItems.map(item=>`<article class="creator-video-card tiktok-video-card"><div class="tiktok-video-embed"><blockquote class="tiktok-embed" cite="${esc(item.url)}" data-video-id="${esc(item.id)}"><section><a target="_blank" rel="noopener noreferrer" href="${esc(item.url)}">View this Volks Arcade TikTok</a></section></blockquote></div><span class="creator-video-label">TIKTOK // CREATOR CLIP</span><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">WATCH ON TIKTOK ↗</a></article>`).join('');
    host.innerHTML=`<section class="creator-channel-hub" id="creator-channels" aria-labelledby="creator-channels-title"><div class="creator-hub-heading"><div><span class="eyebrow">CREATOR CHANNELS // VOLK</span><h2 id="creator-channels-title">Watch <em>wherever you are.</em></h2></div><span class="creator-feed-status">${live.length?`${live.length} CHANNEL${live.length===1?'':'S'} LIVE`:creatorFeedData.ready?(checked.length===2?'LIVE STATUS SYNCED':'PARTIAL LIVE SYNC'):'SYNCING CHANNELS'}</span></div><div class="creator-channel-grid">${platforms.map(item=>`<a class="creator-channel-card creator-${item.key}" href="${item.url}" target="_blank" rel="noopener noreferrer"><span class="creator-channel-icon" aria-hidden="true"><svg class="va-platform-logo"><use href="#va-icon-${item.icon}"></use></svg></span><span><b>${item.name}</b><small>${creatorFeedData.channels?.[item.key]?.isLive===true?'● LIVE NOW':creatorFeedData.channels?.[item.key]?.isLive===false?'Offline':['twitch','kick'].includes(item.key)?'Sync setup needed':'Open channel'}</small></span><span class="creator-channel-arrow">↗</span></a>`).join('')}</div><div class="creator-popular-links creator-top-links" aria-label="More creator content"><a class="creator-more-card creator-more-youtube" href="https://www.youtube.com/@VolksArcade/videos" target="_blank" rel="noopener noreferrer" aria-label="Explore the Volks Arcade YouTube video library"><span class="creator-more-mark" aria-hidden="true"><svg class="va-platform-logo"><use href="#va-icon-youtube"></use></svg></span><span class="creator-more-copy"><small>YOUTUBE · FULL LIBRARY</small><b>Explore every upload</b><em>Videos and gaming highlights</em></span><span class="creator-more-arrow" aria-hidden="true">↗</span></a><a class="creator-more-card creator-more-tiktok" href="https://www.tiktok.com/@volksarcade" target="_blank" rel="noopener noreferrer" aria-label="Open the Volks Arcade TikTok profile"><span class="creator-more-mark" aria-hidden="true"><svg class="va-platform-logo"><use href="#va-icon-tiktok"></use></svg></span><span class="creator-more-copy"><small>TIKTOK · CREATOR PROFILE</small><b>Find the next clip</b><em>Shorts, highlights and live</em></span><span class="creator-more-arrow" aria-hidden="true">↗</span></a></div>${livePlayers?`<div class="broadcast-player-grid">${livePlayers}</div>`:''}${live.some(item=>['youtube','tiktok'].includes(item.key))?`<div class="broadcast-live-links">${live.filter(item=>['youtube','tiktok'].includes(item.key)).map(item=>`<a class="live-pill" href="${item.url}" target="_blank" rel="noopener noreferrer"><i></i> WATCH ${item.name.toUpperCase()} LIVE ↗</a>`).join('')}</div>`:''}</section><section class="creator-video-hub" id="creator-library" aria-label="Creator videos"><div class="creator-hub-heading"><div><span class="eyebrow">CREATOR LIBRARY</span><h2>Clips from <em>Volks Arcade.</em></h2></div><span class="creator-feed-status">TIKTOK + YOUTUBE</span></div><div class="creator-video-layout"><section class="creator-tiktok-column" id="creator-tiktok" aria-labelledby="creator-tiktok-title"><div class="creator-tiktok-heading"><span class="creator-video-label">TIKTOK // LATEST CREATOR POSTS</span><span class="creator-tiktok-live"><i></i> @VOLKSARCADE</span></div><h3 id="creator-tiktok-title">Latest on TikTok</h3><div class="tiktok-profile-embed"><blockquote class="tiktok-embed" cite="https://www.tiktok.com/@volksarcade" data-unique-id="volksarcade" data-embed-type="creator"><section><a target="_blank" rel="noopener noreferrer" href="https://www.tiktok.com/@volksarcade?refer=creator_embed">@volksarcade on TikTok</a></section></blockquote></div><a class="creator-profile-link" href="https://www.tiktok.com/@volksarcade" target="_blank" rel="noopener noreferrer">OPEN TIKTOK PROFILE <b>↗</b></a>${tiktokCards?`<div class="creator-tiktok-extra">${tiktokCards}</div>`:''}</section><aside class="creator-youtube-rail" aria-labelledby="creator-youtube-title"><div class="creator-youtube-heading"><div><span class="creator-video-label">YOUTUBE // VIDEO SHELF</span><h3 id="creator-youtube-title">More clips</h3></div><span class="creator-youtube-count">${youtubeItems.length} VIDEOS</span></div><div class="creator-youtube-list">${youtubeList||'<p class="creator-youtube-empty">New videos are on the way.</p>'}</div><a class="creator-youtube-all" href="https://www.youtube.com/@VolksArcade/videos" target="_blank" rel="noopener noreferrer">SEE ALL ON YOUTUBE <b>↗</b></a></aside></div></section>`;
    const tiktokColumn=host.querySelector('.creator-tiktok-column');
    renderHomeCreatorClips();
    if(videos.some(item=>item.platform==='tiktok')||tiktokColumn){document.getElementById('va-tiktok-embed-script')?.remove();const script=document.createElement('script');script.id='va-tiktok-embed-script';script.async=true;script.src='https://www.tiktok.com/embed.js';document.body.appendChild(script);}
  }
  renderCreatorFeed();
  void refreshCreatorFeed();
  setInterval(()=>{if(document.visibilityState==='visible')void refreshCreatorFeed();},120000);
  document.querySelector('.content-jump-nav')?.addEventListener('click',event=>{const button=event.target.closest('[data-content-jump]');if(!button)return;const target=document.getElementById(button.dataset.contentJump);if(target)target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});});
  document.querySelector('.store-jump-nav')?.addEventListener('click',event=>{const button=event.target.closest('[data-store-jump]');if(!button)return;const target=document.getElementById(button.dataset.storeJump);if(target)target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});});
  document.getElementById('owner-site-form')?.addEventListener('submit',async e=>{
    e.preventDefault();if(currentStaffRole()!=='Owner'){showToast('Only the site owner can save these live controls.');return;}
    const form=e.currentTarget,fd=new FormData(form),maintenance=Object.fromEntries([...form.querySelectorAll('[name="maintenance"]')].map(input=>[input.value,input.checked])),broadcasts=Object.fromEntries([...form.querySelectorAll('[name="broadcast"]')].map(input=>[input.value,input.checked]));
    const parseLines=name=>String(fd.get(name)||'').split(/\r?\n/).map(value=>value.trim()).filter(Boolean).map(parseCreatorVideo);
    const videos=[...parseLines('youtubeVideos'),...parseLines('tiktokVideos')];
    if(videos.some(video=>!video)){showToast('One or more video links are not valid direct YouTube or TikTok video URLs.');return;}
    const existingTitles=new Map((Array.isArray(siteConfiguration.featuredVideos)&&siteConfiguration.featuredVideos.length?siteConfiguration.featuredVideos:defaultFeaturedVideos).map(item=>[item.url,item.title]));
    const settings={siteTitle:String(fd.get('siteTitle')||'').trim().slice(0,40),tagline:String(fd.get('tagline')||'').trim().slice(0,80),status:fd.get('status')==='maintenance'?'maintenance':'online',statusMessage:String(fd.get('statusMessage')||'').trim().slice(0,180),maintenance,broadcasts,featuredVideos:videos.map(video=>({platform:video.platform,url:video.url,title:existingTitles.get(video.url)||(video.platform==='youtube'?'Featured YouTube video':'Volks Arcade TikTok')}))};
    if(!settings.siteTitle||!settings.tagline){showToast('Enter a website name and tagline.');return;}
    const button=form.querySelector('[type="submit"]');button.disabled=true;
    try{const backend=await window.VABackendReady,saved=await backend.saveSiteSettings(settings);siteConfiguration={...settings,...(saved.settings||{})};applySiteConfiguration();renderCreatorFeed();renderOwnerControls();showToast('Live website settings saved.');}
    catch(error){showToast(error.message||'Site settings could not be saved. Check your owner account and connection.');}
    finally{button.disabled=false;}
  });
  const socialGrid=document.querySelector('.social-grid');if(socialGrid)socialGrid.insertAdjacentHTML('beforeend', `<a class="social-card social-unlinked" id="social-steam" href="#" aria-disabled="true"><span class="social-card-number">07 / GAME PROFILE</span><span class="social-large-glyph"><svg class="va-platform-logo"><use href="#va-icon-steam"></use></svg></span><h2>Steam</h2><p>Connect your Steam profile to show the games you play.</p><span class="social-handle">ADD PROFILE URL IN EDIT PROFILE</span><b class="social-out">—</b></a>`);
  document.getElementById('page-socials').insertAdjacentHTML('beforeend', `<section class="community-xp-panel panel-card"><div class="card-title-row"><div><span class="eyebrow">PLAY · CONNECT · CREATE</span><h3>Community XP missions</h3></div><span class="preview-chip">ONE-TIME REWARDS</span></div><p>Connect Twitch, YouTube or Kick on My Profile to automatically verify a follow and earn +100 XP plus a permanent badge. Discord, Instagram, TikTok, Steam and faction claims are reviewed by staff.</p><div id="community-xp-missions-list" class="community-xp-mission-grid"></div><small class="demo-note">Twitch, YouTube and Kick follows verify automatically from My Profile. Discord, Instagram, TikTok, Steam and faction claims still need staff review.</small></section>`);
  document.getElementById('community-xp-missions-list').addEventListener('submit',async e=>{const form=e.target.closest('[data-community-claim]');if(!form)return;e.preventDefault();const mission=communityMissionCatalog().find(item=>item.id===form.dataset.communityClaim),proof=String(new FormData(form).get('proof')||'').trim();if(!mission||!proof)return;const previous=[...(data.communityClaims||[])].reverse().find(item=>item.username.toLowerCase()===data.profile.display.toLowerCase()&&item.missionId===mission.id);if(previous&&['pending','approved'].includes(previous.status)){showToast('This mission is already claimed or complete.');return;}if(databaseMode){try{const backend=await window.VABackendReady;await backend.submitCommunityXpClaim({user_id:data.currentUserId,mission_key:mission.id,provider:mission.platform,proof,xp_reward:mission.xp});data.communityClaims.push({id:`claim-${Date.now()}`,username:data.profile.display,missionId:mission.id,platform:mission.platform,proof,xp:mission.xp,status:'pending',submittedAt:new Date().toISOString()});renderCommunityMissions();showToast(`${mission.platform} XP claim sent for staff review.`);}catch(error){showToast(error.message||'Community XP claim could not be saved.');}return;}data.communityClaims.push({id:`community-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,username:data.profile.display,missionId:mission.id,platform:mission.platform,proof,xp:mission.xp,status:'pending',submittedAt:new Date().toISOString()});persist();renderCommunityMissions();showToast(`${mission.platform} XP claim sent for staff review.`);});
  window.addEventListener('va-password-recovery',()=>openModal('password-reset'));
  const requestedRoute=location.hash.slice(1);
  if(databaseMode){window.VABackendReady.then(async backend=>{await refreshSiteConfiguration();await refreshRecentSignups();const auth=await backend.currentUser();if(auth.user)await hydrateBackendUser(backend,auth.user);else clearLiveGuestState();if(auth.user)await resumeSocialFollowConnection(backend);if(auth.user&&new URLSearchParams(location.search).has('kick-connected')){history.replaceState({},'',location.pathname+'#profile');showToast('Kick account connected. Follow VolksArcade on Kick to earn the supporter badge and 100 XP automatically.');}if(auth.user&&new URLSearchParams(location.search).has('kick-error')){history.replaceState({},'',location.pathname+'#profile');showToast('Kick connection could not be completed. Please try again.');}update();if(requestedRoute&&document.getElementById(`page-${requestedRoute}`))route(requestedRoute);}).catch(error=>{clearLiveGuestState();update();console.error('Database unavailable:',error);showToast('Account service could not connect: '+(error.message||'check your connection and try again.'));});}
  else if (requestedRoute && document.getElementById(`page-${requestedRoute}`)) route(requestedRoute);
  update(); renderChallenges(); renderMembers(); renderRecentActivity(); renderHomeCreatorClips(); refreshWeeklyLeaderboard(); renderAdminFactions(); renderAdminClaims(); renderPremiumClaims(); renderAdminStaff(); renderAdminMembers(); renderSanctions(); renderAdminChatReview(); applyAdminPermissions();setInterval(()=>{if(databaseMode&&data.currentUserId)refreshAccountNotifications();},30_000);setInterval(()=>{renderSanctions();renderMembers();refreshRecentSignups();if(databaseMode&&data.currentUserId&&can(currentStaffRole(),'manageMembers')&&document.getElementById('page-members')?.classList.contains('active'))refreshMemberDirectory();if(databaseMode&&data.currentUserId&&currentStaffRole())refreshBackendAdminData();},120_000);
})();

