#!/usr/bin/env bash
# Encode render-reel.cjs's frames (already 1080x1920: the stage with the
# page's sliders, captured at deviceScaleFactor 3) into the Reel MP4s.
#
#   scripts/social/encode-reel.sh -f /tmp/reel-frames -o /tmp/home-alone [-p reel-plan.cjs] [-r 30] [-c 5] [-d 0.6] [-t "matthewluxford.co.uk/playground"]
#
# Writes <out>.mp4 (no text), <out>-endcard.mp4 (the URL over the last -c
# seconds, centred in the frame, Inter Medium 54px, fading in over 0.6s while
# the scene dims to -d black under it: 60% unless given),
# <out>-reel.mp4 (the end-card cut at CRF 19, the one to post) and
# <out>-contact.png (eight frames to check). Needs ffmpeg and the Inter font.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
FRAMES=reel-frames FPS=30 OUT=home-alone CARD=5 CRF=17 DIM=0.6 PLANF=reel-plan.cjs TEXT="matthewluxford.co.uk/playground"
while getopts "f:r:o:c:t:q:d:p:" o; do case $o in
  f) FRAMES=$OPTARG;; r) FPS=$OPTARG;; o) OUT=$OPTARG;; c) CARD=$OPTARG;; t) TEXT=$OPTARG;; q) CRF=$OPTARG;; d) DIM=$OPTARG;; p) PLANF=$OPTARG;;
esac; done

N=$(ls "$FRAMES"/f*.png | wc -l)
DUR=$(python3 -c "print($N/$FPS)")
FONT=/usr/share/fonts/opentype/inter/Inter-Medium.otf
x264(){ echo -c:v libx264 -preset slow -crf "$1" -profile:v high -level 4.2 -pix_fmt yuv420p -g "$FPS" -bf 2 -movflags +faststart -an -r "$FPS"; }

ffmpeg -y -hide_banner -loglevel error -framerate "$FPS" -i "$FRAMES/f%05d.png" $(x264 "$CRF") "$OUT.mp4"

# end card: the URL in the middle of the frame, white with a faint shadow,
# fading in over 0.6s as the scene flicks through 1-bit and back
T0=$(python3 -c "print($DUR-$CARD)")
ESC=${TEXT//:/\\:}
DT="drawtext=fontfile=$FONT:text='$ESC':fontsize=54:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2:shadowcolor=black@0.35:shadowx=0:shadowy=2"
DT="$DT:alpha='if(lt(t,$T0),0,min(1,(t-$T0)/0.6))'"
# the scene dims under the URL as it fades in, or the URL is hard to read over
# the 1-bit roofs (Home Alone's first Reel had no dim; Matthew, 1 Dec 2026)
FC="color=c=black@$DIM:s=1080x1920:r=$FPS:d=$DUR,format=rgba,fade=t=in:st=$T0:d=0.6:alpha=1[dim];[0:v][dim]overlay=format=auto,$DT"
ffmpeg -y -hide_banner -loglevel error -framerate "$FPS" -i "$FRAMES/f%05d.png" -filter_complex "$FC" $(x264 "$CRF") "$OUT-endcard.mp4"
ffmpeg -y -hide_banner -loglevel error -framerate "$FPS" -i "$FRAMES/f%05d.png" -filter_complex "$FC" $(x264 19) "$OUT-reel.mp4"

PLAN="$HERE/$PLANF" python3 "$HERE/reel-contact.py" "$FRAMES" "$FPS" "$OUT-contact.png"
ls -la "$OUT.mp4" "$OUT-endcard.mp4" "$OUT-reel.mp4" "$OUT-contact.png"
for f in "$OUT.mp4" "$OUT-reel.mp4"; do
  ffprobe -v error -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_frames -show_entries format=duration,bit_rate -of compact "$f"
done
