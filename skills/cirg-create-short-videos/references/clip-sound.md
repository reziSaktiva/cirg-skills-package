# Clip sound in the short videos

Checked: the raw clips do carry their own sound, such as sizzle and clinks, but `apply` mutes it by default. So the video without sounds is silent, unless a reel part keeps its clip sound (`"sound": true` on the segment) or the reel has no music (`"music": false`); then that clip sound stays in it, kept low and even.
