-- Run AFTER creating the photo bot in the admin panel (Bots -> create: username wene, name "Wêne · Rûpel", kind "صور", language Kurmancî, 1 per day).
-- Sets picture, cover and bio of the account. The pictures are served from rupel.app/bots/ (they are in the repo, folder Rupel/public/bots).
update public.profiles
set avatar_url = 'https://rupel.app/bots/wene-avatar.png',
    cover_url  = 'https://rupel.app/bots/wene-cover.jpg',
    bio = '🤖 Boteke Rûpelê ye. Her roj wêneyek ji Wikimedia Commons. Wêne bi lîsansa azad in; navê wênekêş û lîsans li binê her postê ne.'
where username = 'wene';
-- check:  select username, full_name, avatar_url, left(bio,40) from public.profiles where username = 'wene';
