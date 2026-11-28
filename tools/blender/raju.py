"""Anti-Terrorism Raju Memorial Sculpture (beside the TSC, University of Dhaka), Shyamal Chowdhury, 1997.

Raised in memory of student Moin Hossain Raju, killed in 1992 while leading a march against
campus violence. The monument has no OSM footprint, only a point: the origin is that point,
ground at y=0, and the group faces local -z (the game turns it with yaw, see
src/world/landmark-defs/raju.ts).

What makes it read as the Raju sculpture: a row of young men and women in dark bronze standing
close together arm in arm, the one at the centre raising a clenched fist, on a stepped
rectangular plinth. The figures come from the shared builder in tools/blender/aparajeyo.py.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403
from aparajeyo import figure  # noqa: E402

reset()
BRONZE = mat("bronze", 0x3e3a33, 0.55, 0.45)
CONC = mat("plinth_concrete", 0xbdb9af, 0.9)
STEP = mat("plinth_steps", 0xd2cec4, 0.85)

parts = []
# ---- stepped plinth ------------------------------------------------------------------------
for (w, d, y0, y1) in ((13.0, 7.0, 0.0, 0.4), (12.0, 6.0, 0.4, 0.8)):
    parts.append(box("step", w, y1 - y0, d, (0, (y0 + y1) / 2, 0), STEP))
parts.append(box("plinth", 10.6, 1.3, 4.6, (0, 0.8 + 0.65, 0), CONC))
parts.append(box("plinth_cap", 11.0, 0.25, 5.0, (0, 2.1 + 0.125, 0), CONC))
TOP = 2.35

# ---- the group: seven figures in a shallow arc, arm in arm ---------------------------------
H = 3.4
N = 7
R = 14.0  # radius of the arc, centred in front of the group
GAP = 1.3  # metres between neighbours
s = H / 1.75
reach = GAP / 2 / s  # half a gap in the figures' reference metres
LINK = ((0.3, 1.12, -0.06), (reach, 1.0, -0.1))  # hand meets the neighbour's at the midpoint
DRESS = ["trousers", "sari", "trousers", "trousers", "lungi", "sari", "trousers"]
for i in range(N):
    a = (i - (N - 1) / 2) * GAP / R
    x = R * math.sin(a)
    z = -R + R * math.cos(a)  # ends of the arc come slightly forward
    arms = {}
    if i > 0:
        arms["L"] = ((-LINK[0][0], LINK[0][1], LINK[0][2]), (-LINK[1][0], LINK[1][1], LINK[1][2]))
    if i < N - 1:
        arms["R"] = LINK
    if i == N // 2:  # the centre figure raises a clenched fist
        arms["R"] = ((0.33, 1.72, -0.06), (0.3, 2.08, -0.08))
        arms["L"] = ((-0.3, 1.12, -0.06), (-reach, 1.0, -0.1))
    if i == N // 2 + 1:  # so its right-hand neighbour hangs its left arm free
        arms.pop("L", None)
    h = H * (1.04 if i == N // 2 else (0.95 if DRESS[i] == "sari" else 1.0))
    body, _ = figure(x, z + 0.4, -a, h, BRONZE, base=TOP, dress=DRESS[i], arms=arms,
                     stride=0.1 if i % 2 else 0.0, hair=DRESS[i] == "sari")
    parts += body

ob = join("raju", parts)
meta(ob, landmark="raju")
export(out_path(), [ob])
