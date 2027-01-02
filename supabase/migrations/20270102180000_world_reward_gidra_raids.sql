-- Extend the 20270102085728 World 1 grant allowlist with the finished gear of Gidra's three raids, the Prism Vault, the Jade Court and
-- the Bone Choir (src/data/gidraGear.js), and the fifteen class trophies of those instances (src/data/instanceRelics.js).
CREATE OR REPLACE FUNCTION public.grant_world_reward(p_reward_id text, p_user_id uuid, p_kind text, p_item_id text, p_amount integer)
 RETURNS TABLE(granted boolean, version bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  inserted_id text;
  state_doc jsonb;
  current_count bigint;
  current_xp numeric;
  current_version bigint;
begin
  if p_reward_id is null or length(p_reward_id) < 8 or length(p_reward_id) > 180
     or p_kind not in ('good','material','gold','xp','gear','rift_clear')
     or p_item_id is null or length(p_item_id) > 48
     or p_amount is null or p_amount < 1 or p_amount > 100000 then
    raise exception 'invalid_reward';
  end if;

  insert into public.world_reward_claims(reward_id,user_id,kind,item_id,amount)
  values (p_reward_id,p_user_id,p_kind,p_item_id,p_amount)
  on conflict (reward_id) do nothing
  returning reward_id into inserted_id;
  if inserted_id is null then
    select c.version into current_version from public.characters c where c.user_id=p_user_id;
    return query select false, current_version;
    return;
  end if;

  select c.state, c.version into state_doc, current_version
  from public.characters c where c.user_id=p_user_id for update;
  if state_doc is null then raise exception 'character_not_found'; end if;

  if p_kind='gold' then
    state_doc := jsonb_set(state_doc, '{gold}',
      to_jsonb(least(1000000, coalesce((state_doc->>'gold')::integer,0)+p_amount)), true);
  elsif p_kind='xp' then
    if p_item_id not in ('strength','agility','stamina','attack','defense','mining','smithing','fishing','cooking','woodcutting','firemaking') then
      raise exception 'invalid_xp_skill';
    end if;
    current_xp := coalesce((state_doc->'xp'->>p_item_id)::numeric,0);
    state_doc := jsonb_set(state_doc, array['xp',p_item_id],
      to_jsonb(least(2000000000,current_xp+p_amount)), true);
  elsif p_kind='good' then
    current_count := coalesce((state_doc->'goods'->>p_item_id)::integer,0);
    state_doc := jsonb_set(state_doc, array['goods',p_item_id],
      to_jsonb(least(99999,current_count+p_amount)), true);
  elsif p_kind='material' then
    current_count := coalesce((state_doc->'materials'->>p_item_id)::integer,0);
    state_doc := jsonb_set(state_doc, array['materials',p_item_id],
      to_jsonb(least(99999,current_count+p_amount)), true);
  elsif p_kind='rift_clear' then
    if p_item_id <> 'rift' or p_amount <> 1 then raise exception 'invalid_rift_clear'; end if;
    state_doc := jsonb_set(state_doc, '{riftClearAt}',
      to_jsonb(floor(extract(epoch from now()) * 1000)::bigint), true);
  elsif p_kind='gear' then
    -- A piece picked up off World 1's ground (server/ground.js) was taken out of the dropper's record when it was
    -- dropped, so any gear id may be paid back out under a ground reward id.
    if p_amount <> 1 or (p_item_id !~ '^[a-z0-9_]{1,48}$' or p_reward_id not like 'ground:%') and p_item_id not in (
      'demonhelm','demonchest','demonarms','demonlegs','demonboots','demonsword','demonshield',
      'holyhelm','holychest','holyarms','holylegs','holyboots','holyhammer','ashenbrand',
      'yetikingaxe','volcanumwing','volcanumheart','grandiosestaff','grandiosering',
      'holyhammer_twohand','varkarnhammer','varkarncape',
      'morrowgauntscythe','morrowgauntring',
      'velthrascythe','velthrabloom',
      'bellwardenclaw','bellwardenknell',
      'skyrendglaive','skyrendeye',
      'quagmawspear','quagmawlantern',
      'grimthreshscythe','grimthreshlantern',
      'sobekaraegis','sobekarfang','sobekarbow','sobekarquiver',
      'orcgreataxe','felskullstaff',
      'urgothmaul','urgotheye','urgothmantle','brakkscythe','mograstaff',
      'kharzulmaul','mountainheart','kharzulring','skorrshield','asharawand',
      'vaelsaber','vaelgreatsword','vaelshortbow','vaelwand','vaeldagger',
      'noctyrdual','noctyrgreatsword','noctyrbow','noctyrstaff','noctyrblade',
      'noctyrhelm','noctyrchest','noctyrarms','noctyrlegs','noctyrboots',
      'gorrimaxe','gorrimhammer','gorrimcrossbow','gorrimwand','gorrimdagger',
      'blackrockaxe','blackrockmaul','blackrockbow','blackrockstaff','blackrockhammer',
      'blackrockhelm','blackrockchest','blackrockarms','blackrocklegs','blackrockboots',
    'relicdarksyclewarrior','relicdarksyclelongbow','relicdarksyclemage','relicdarksyclepaladin','relicdarksyclerogue',
    'relicbudgewarrior','relicbudgeranger','relicbudgemage','relicbudgehammer','relicbudgerogue',
    'relicsobekarwarrior','relicsobekarranger','relicsobekarmage','relicsobekarpaladin','relicsobekardagger',
    'relicpiratecovewarrior','relicpiratecoveranger','relicpiratecovemage','relicpiratecovehammer','relicpiratecoverogue',
    'relicsunlesscourtwarrior','relicsunlesscourtranger','relicsunlesscourtmage','relicsunlesscourtpaladin','relicsunlesscourtdagger',
    'relicvolcanowarrior','relicvolcanolongbow','relicvolcanomage','relicvolcanopaladin','relicvolcanodagger',
    'reliciceonesword','reliciceranger','relicicemage','relicicepaladin','relicicerogue',
    'relictidewarrior','relictideranger','relictidestaff','relictidehammer','relictiderogue',
    'relicvarkarnonesword','relicvarkarnranger','relicvarkarnmage','relicvarkarnhammer','relicvarkarndagger',
    'relicmorrowonesword','relicmorrowlongbow','relicmorrowmage','relicmorrowpaladin','relicmorrowrogue',
    'relicvelthrawarrior','relicvelthralongbow','relicvelthrastaff','relicvelthrapaladin','relicvelthrarogue',
    'relicbellwardenonesword','relicbellwardenlongbow','relicbellwardenstaff','relicbellwardenpaladin','relicbellwardenrogue',
    'relicskyrendwarrior','relicskyrendranger','relicskyrendmage','relicskyrendhammer','relicskyrenddagger',
    'relicquagmawwarrior','relicquagmawranger','relicquagmawstaff','relicquagmawpaladin','relicquagmawrogue',
    'relicgrimthreshonesword','relicgrimthreshranger','relicgrimthreshmage','relicgrimthreshhammer','relicgrimthreshrogue',
    'relicsewersonesword','relicsewerslongbow','relicsewersmage','relicsewershammer','relicsewersrogue',
    'relicmineonesword','relicmineranger','relicminestaff','relicminepaladin','relicminerogue',
    'relicdeepswarrior','relicdeepsranger','relicdeepsstaff','relicdeepspaladin','relicdeepsrogue',
    'relicblackrockwarrior','relicblackrockranger','relicblackrockstaff','relicblackrockpaladin','relicblackrockrogue',
    'relictitanfoldwarrior','relictitanfoldlongbow','relictitanfoldmage','relictitanfoldpaladin','relictitanfolddagger',
    'relicemberdeepwarrior','relicemberdeepranger','relicemberdeepmage','relicemberdeeppaladin','relicemberdeepdagger',
    'relicdawnthroneonesword','relicdawnthroneranger','relicdawnthronemage','relicdawnthronepaladin','relicdawnthronerogue',
    'relichellthronewarrior','relichellthronelongbow','relichellthronemage','relichellthronepaladin','relichellthronedagger',
      'juggernautmaul','dawnspiremantle','oathstar','juggernautring','aurelionstaff',
      'shadowkinggreatsword','shadowkingshroud','eclipseheart','shadowkingring','malgrathdagger',
    'ankharetgreatsword','ankharetmaul','ankharetbow','ankharetstaff','ankharetdagger',
    'malzagothgreatsword','malzagothmaul','malzagothbow','malzagothstaff','malzagothdagger',
    'relichellmawonesword','relichellmawranger','relichellmawmage','relichellmawpaladin','relichellmawrogue',
    'relicriddletombwarrior','relicriddletombranger','relicriddletombstaff','relicriddletombpaladin','relicriddletombrogue',
    'lanternhelm','lanternchest','lanternarms','lanternlegs','lanternboots','ilvaneneck','ilvanestaff','ilvanedagger',
    'farshothelm','farshotchest','farshotarms','farshotlegs','farshotboots','serethacloak','serethabow','serethadagger',
    'twainhelm','twainchest','twainarms','twainlegs','twainboots','vaelisring','vaelisdual','vaelisgreatsword',
    'weigherhelm','weigherchest','weigherarms','weigherlegs','weigherboots','weighershield','oramundneck','oramundhammer','oramundgreatsword',
    'starwrighthelm','starwrightchest','starwrightarms','starwrightlegs','starwrightboots','orsolenring','orsolenstaff','orsolenhammer',
    'vanehelm','vanechest','vanearms','vanelegs','vaneboots','vaneshield','vanecape','vanegreatsword','vanehammer',
    'thornehelm','thornechest','thornearms','thornelegs','thorneboots','thorneneck','thornebow','thornedagger',
    'marrowhelm','marrowchest','marrowarms','marrowlegs','marrowboots','marrowneck','marrowstaff','marrowdagger',
    'headsmanhelm','headsmanchest','headsmanarms','headsmanlegs','headsmanboots','mordrakering','mordrakegreatsword','mordrakemaul',
    'veyhelm','veychest','veyarms','veylegs','veyboots','veyring','veydual','veygreatsword',
    'sangravehelm','sangravechest','sangravearms','sangravelegs','sangraveboots','sangraveshield','sangravecape','sangravering','sangravegreatsword','sangravestaff',
    'brachyonshield','brachyonneck',
    'skathrixshield','skathrixring',
    'gristleshield','gristlering',
    'korvausring','korvausmaul',
    'reguloncape','regulongreatsword',
    'auronaxneck','auronaxring','auronaxgreatsword',
    'lupharrneck','lupharrdagger',
    'widowcape','veshkarastaff',
    'noctharyxneck','noctharyxmaul',
    'relicorrerywarrior','relicorreryranger','relicorrerystaff','relicorrerypaladin','relicorreryrogue',
    'relicsangraveonesword','relicsangraveranger','relicsangravemage','relicsangravepaladin','relicsangraverogue',
    'gravewrighthelm','gravewrightchest','gravewrightarms','gravewrightlegs','gravewrightboots','gravewrightsword',
    'gravewrightmaul','gravewrightbow','gravewrightstaff','gravewrightdagger','gravewrightneck','kennelneck',
    'haskhelm','haskchest','haskarms','hasklegs','haskboots','hasksword',
    'haskmaul','haskbow','haskstaff','haskdagger','haskcape','corvinhelm',
    'corvinchest','corvinarms','corvinlegs','corvinboots','corvinsword','corvinmaul',
    'corvinbow','corvinstaff','corvindagger','corvincape','countesshelm','countesschest',
    'countessarms','countesslegs','countessboots','countesssword','countessmaul','countessbow',
    'countessstaff','countessdagger','countessring','gargoylering','plaguehelm','plaguechest',
    'plaguearms','plaguelegs','plagueboots','plaguesword','plaguemaul','plaguebow',
    'plaguestaff','plaguedagger','plagueneck','patchworkring','evainehelm','evainechest',
    'evainearms','evainelegs','evaineboots','evainesword','evainemaul','evainebow',
    'evainestaff','evainedagger','evainecape','dukehelm','dukechest','dukearms',
    'dukelegs','dukeboots','dukesword','dukemaul','dukebow','dukestaff',
    'dukedagger','dukecape','dukering','dukeneck','khezzikneck','siccaracape',
    'brannochhelm','brannochchest','brannocharms','brannochlegs','brannochboots','brannochsword',
    'brannochmaul','brannochbow','brannochstaff','brannochdagger','brannochring','quillhelm',
    'quillchest','quillarms','quilllegs','quillboots','quillsword','quillmaul',
    'quillbow','quillstaff','quilldagger','quillneck','vesskirring','lumivanecape',
    'ommneck','skolathring','olethahelm','olethachest','olethaarms','olethalegs',
    'olethaboots','olethasword','olethamaul','olethabow','olethastaff','olethadagger',
    'olethaneck','ysmeracape','ysmeraneck','ysmeraring',
    'relichollowmereonesword','relichollowmereranger','relichollowmeremage','relichollowmerepaladin','relichollowmererogue',
    'relicloomdeepwarrior','relicloomdeepranger','relicloomdeepstaff','relicloomdeeppaladin','relicloomdeeprogue',
    -- Glassfall Vale: the Cinderguard's and the Stormwake's stores.
    'cinderboots','cindergloves','cinderlegs','cinderhelm','cinderchest','cinderblade','cinderbow','cinderstaff','cinderstandard',
    'stormboots','stormgloves','stormlegs','stormhelm','stormchest','stormblade','stormbow','stormstaff','stormstandard',
    'brinebackring','brinebackdagger',
    'sigrunnshield','sigrunnneck','sigrunnbow','sigrunnhammer',
    'rimejarlhelm','rimejarlchest','rimejarlarms','rimejarllegs','rimejarlboots','rimejarlcape','hrodvargreatsword','hrodvarstaff',
    'wellbreakerneck','harratmaul','harratsword',
    'urnbackshield','urnbackring',
    'viperqueenhelm','viperqueenchest','viperqueenarms','viperqueenlegs','viperqueenboots','viperqueencape','nazrethdual','nazrethstaff','nazrethbow',
    'relicrimewakewarrior','relicrimewakeranger','relicrimewakestaff','relicrimewakepaladin','relicrimewakerogue',
    'relicdrycisternonesword','relicdrycisternranger','relicdrycisternmage','relicdrycisternpaladin','relicdrycisternrogue',
    'puffgutring','puffgutsword',
    'amanitashield','amanitaneck','amanitadual','amanitabow',
    'boletehelm','boletechest','boletearms','boletelegs','boleteboots','boletecape','boletemaul','boletestaff',
    'kegtuskshield','kegtuskring',
    'madamsquibneck','squibdagger','squibbow',
    'bangbottlehelm','bangbottlechest','bangbottlearms','bangbottlelegs','bangbottleboots','bangbottlecape','bangbottlegreatsword','bangbottlehammer','bangbottlestaff',
    'relicundercapwarrior','relicundercaplongbow','relicundercapmage','relicundercappaladin','relicundercaprogue',
    'relicsquibworkswarrior','relicsquibworksranger','relicsquibworksstaff','relicsquibworkspaladin','relicsquibworksrogue',
    'strongmanneck','strongmanmaul',
    'dapplegrinring',
    'pennyseerhelm','pennyseerchest','pennyseerarms','pennyseerlegs','pennyseerboots','pennyseershield','pennyseerneck','pennyseerstaff',
    'farrowscape','farrowsdual','farrowsbow',
    'ringmasterhelm','ringmasterchest','ringmasterarms','ringmasterlegs','ringmasterboots','ringmastercape','ringmastergreatsword','ringmasterdagger','ringmasterstaff',
    'foldedhelm','foldedchest','foldedarms','foldedlegs','foldedboots','foldedshield','foldedring','foldedsword',
    'inkblotring',
    'paperqueenneck','paperqueenhammer','paperqueendagger',
    'cranewyrmcape','cranewyrmbow',
    'unfinishedhelm','unfinishedchest','unfinishedarms','unfinishedlegs','unfinishedboots','unfinishedneck','unfinishedgreatsword','unfinisheddual','unfinishedstaff',
    'reliccarnivalwarrior','reliccarnivalranger','reliccarnivalstaff','reliccarnivalpaladin','reliccarnivalrogue',
    'relicstorybookwarrior','relicstorybookranger','relicstorybookmage','relicstorybookpaladin','relicstorybookdagger',
    'splitneck','glintdual',
    'geodeshield','geodehammer',
    'lensring','lensstaff',
    'glasswinghelm','glasswingchest','glasswingarms','glasswinglegs','glasswingboots','glasswingbow',
    'echoring','echosword',
    'veinmawcape','veinmawscythe',
    'candleneck','candledagger',
    'vaelithhelm','vaelithchest','vaelitharms','vaelithlegs','vaelithboots','vaelithcape','vaelithgreatsword','vaelithstaff',
    'thresholdshield','thresholdhammer',
    'kettlering','kettlemaul',
    'whitefeathercape','whitefeatherdual',
    'greatbellneck','greatbellstaff',
    'koiring','koibow',
    'ninefoldhelm','ninefoldchest','ninefoldarms','ninefoldlegs','ninefoldboots','ninefoldspear',
    'peachneck','peachdagger',
    'oruyenhelm','oruyenchest','oruyenarms','oruyenlegs','oruyenboots','oruyenneck','oruyengreatsword','oruyenstaff',
    'tollring','tollmaul',
    'lureneck','lurestaff',
    'sisterveilhelm','sisterveilchest','sisterveilarms','sisterveillegs','sisterveilboots','veildagger',
    'cantorneck','cantorhammer',
    'boxerring','reefboxerdual',
    'nautilusshield','nautilussword',
    'marrowcape','marrowbow',
    'karthoumhelm','karthoumchest','karthoumarms','karthoumlegs','karthoumboots','karthoumring','karthoumgreatsword','karthoumstaff',
    'relicprismvaultwarrior','relicprismvaultlongbow','relicprismvaultmage','relicprismvaultpaladin','relicprismvaultdagger',
    'relicjadecourtonesword','relicjadecourtranger','relicjadecourtmage','relicjadecourtpaladin','relicjadecourtrogue',
    'relicbonechoirwarrior','relicbonechoirranger','relicbonechoirstaff','relicbonechoirhammer','relicbonechoirrogue'
    ) then
      raise exception 'invalid_gear';
    end if;
    state_doc := jsonb_set(state_doc, '{crafted}',
      coalesce(state_doc->'crafted', '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array['crafted',p_item_id], 'true'::jsonb, true);
  end if;

  update public.characters as c set state=state_doc,
    gold=coalesce((state_doc->>'gold')::integer,c.gold),
    version=c.version+1, updated_at=now()
  where c.user_id=p_user_id returning c.version into current_version;
  return query select true, current_version;
end;
$function$;

revoke all on function public.grant_world_reward(text,uuid,text,text,integer) from public, anon, authenticated;
grant execute on function public.grant_world_reward(text,uuid,text,text,integer) to service_role;
