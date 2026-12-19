# Support-free flat-pin bracket

Original bracket concept with single flat alignment-pin arms, 45-degree chamfered tips, a tray, a front end stop, and a side rail. There is no lower jaw or closed hook.

## Build

Run with Blender:

```sh
blender -b --python make_bracket.py
```

The script writes `bracket-support-free.stl` and `bracket-support-free.json` in millimetres.

## Print orientation

Print with the tray back on the bed and +Z upward. The pin arms are coplanar with the tray, and the phone rails are vertical prisms. No supports are intended.

The generated mesh currently checks as manifold with no boundary edges and no downward overhang faces above the bed in the script's geometric check. A slicer review and physical print, phone-fit, and alignment validation are still required before use.
