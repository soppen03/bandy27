#!/bin/bash
# Later som om appen er lastet ned fra nettet, og ser hva Mac-en sier når den åpnes: «Åpne likevel» eller «skadet»?
cd "$(dirname "$0")"
{
  sw_vers; spctl --status
  hdiutil attach -nobrowse -quiet ut/Bandy27-mac.dmg
  rm -rf ~/Downloads/provemappe; mkdir -p ~/Downloads/provemappe
  ditto "/Volumes/Bandy 27/Bandy 27.app" "$HOME/Downloads/provemappe/Bandy 27.app"
  hdiutil detach -quiet "/Volumes/Bandy 27"
  A="$HOME/Downloads/provemappe/Bandy 27.app"
  xattr -r -w com.apple.quarantine "0081;$(printf %x "$(date +%s)");Safari;$(uuidgen)" "$A"
  codesign --verify --deep --strict --verbose=1 "$A"
  spctl --assess --type execute -vv "$A"
  syspolicy_check distribution "$A"
} > prove/advarsel.txt 2>&1
cat prove/advarsel.txt
open "$HOME/Downloads/provemappe/Bandy 27.app" >> prove/advarsel.txt 2>&1 &
sleep 15
screencapture -x prove/advarsel.png
echo "::notice title=advarsel::$(tr '\n' '|' < prove/advarsel.txt | cut -c1-1800)"
exit 0
