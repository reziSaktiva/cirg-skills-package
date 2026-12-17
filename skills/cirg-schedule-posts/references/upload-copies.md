# Upload copies for big videos

Buffer's sign-in takes files of 100 MB or less. A finished video over that is posted as an **upload copy**, which `cirg posts` makes itself.

## What `cirg posts` does

- A video at or under 100 MB is posted as it is. Nothing is made.
- A bigger video gets `<type>-upload.mp4` (`reel-upload.mp4`, `story-upload.mp4`) in the same version folder: 95 MB at most, with 128 kbps sound (Instagram asks for that). The first run takes a minute or two while it is made; later runs reuse the copy.
- The finished version is never changed. The post's `upload` names the file to send: use that file, not the version.
- The post carries a `notes` line saying a copy is used. Pass it on in one sentence ("the reel is big, so I'm posting a smaller copy; your finished reel is untouched").
- The `record` command printed with the post already names the copy in `--file`. Run it as printed.

## When it stops

If even the smallest copy would be over 100 MB (a very long video), the post is `refused` with a plain reason and nothing is made in Buffer. Tell the editor in one sentence that the video is too long to post through Buffer as it is and ask whether to shorten it. Stop there for that video: the editor decides.
