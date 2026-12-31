# Live test and demo recording

`record.py` drives the running app against the real services, records the screen and adds a narration
(`edge-tts`, no key needed; set `VOICE` to change the voice). Long waits are sped up and labelled.

## Input video
`asl-sample.mp4` is a 28 second excerpt (from 0:10, resized, no audio) of
[ASL Video Series: Parents Supporting Children](https://commons.wikimedia.org/wiki/File:ASL_Video_Series-_Parents_Supporting_Children.webm),
Centers for Disease Control and Prevention, signed by Amy E. Peterson, Certified Deaf Interpreter.
US federal government work, public domain. Use here does not imply endorsement by the CDC or the signer.

The published English transcript of the opening begins:

> Children and teens react to stressful situations, in part, from how they see from the adults around them reacting.

## Run
In GitHub: add the `SIGNSPEAK_API_KEY` and `OPENROUTER_API_KEY` repository secrets, then run the
**Live demo** workflow. The video, screenshots and results are published to the `demo-results` branch.
