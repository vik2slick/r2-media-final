R2 MEDIA MUSIC FOLDER
=====================
Every audio file in this folder plays on the website.

To add songs:    easiest is the editor (yoursite.com/admin → Pages & settings → Music playlist).
                 Or copy .mp3 (best), .m4a, .ogg or .wav files here and push to GitHub
To remove songs: delete the file from public/music (on github.com: open the file, then the trash icon).
                 The playlist drops it automatically on the next build
To set order:    start file names with numbers, e.g. "01 Artist - Song.mp3"
Titles:          "Artist - Song Title.mp3" shows as "Song Title · Artist"

playlist.json is rebuilt automatically on every build. To set a custom title or
order, edit it by hand: your edits are kept for files that are still here.

Cloudflare's limit is 25 MB per file (a 128-192 kbps MP3 is well under).
Only upload music you have the rights to play publicly.
