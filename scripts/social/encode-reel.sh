#!/usr/bin/env bash
# Encode render-reel.cjs's frames (already 1080x1920: the stage with the
# page's sliders, captured at deviceScaleFactor 3) into the Reel MP4s.
#
#   scripts/social/encode-reel.sh -f /tmp/reel-frames -o /tmp/home-alone [-r 30] [-c 5] [-t "matthewluxford.co.uk/playground"]
#
# Writes <out>.mp4 (no text), <out>-endcard.mp4 (the URL over the last -c
# seconds, centred in the frame, Inter Medium 54px, fading in over 0.6s),
# <out>-reel.mp4 (the end-card cut at CRF 19, the one to post) and
# <out>-contact.png (eight frames to check). Needs ffmpeg and the Inter font.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
FRAMES=reel-frames FPS=30 OUT=home-alone CARD=5 CRF=17 TEXT="matthewluxford.co.uk/playground"
while getopts "f:r:o:c:t:q:" o; do case $o in
  f) FRAMES=$OPTARG;; r) FPS=$OPTARG;; o) OUT=$OPTARG;; c) CARD=$OPTARG;; t) TEXT=$OPTARG;; q) CRF=$OPTARG;;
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
ffmpeg -y -hide_banner -loglevel error -framerate "$FPS" -i "$FRAMES/f%05d.png" -vf "$DT" $(x264 "$CRF") "$OUT-endcard.mp4"
ffmpeg -y -hide_banner -loglevel error -framerate "$FPS" -i "$FRAMES/f%05d.png" -vf "$DT" $(x264 19) "$OUT-reel.mp4"

PLAN="$HERE/reel-plan.cjs" python3 "$HERE/reel-contact.py" "$FRAMES" "$FPS" "$OUT-contact.png"
ls -la "$OUT.mp4" "$OUT-endcard.mp4" "$OUT-reel.mp4" "$OUT-contact.png"
for f in "$OUT.mp4" "$OUT-reel.mp4"; do
  ffprobe -v error -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_frames -show_entries format=duration,bit_rate -of compact "$f"
done
