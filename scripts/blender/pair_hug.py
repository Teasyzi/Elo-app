"""Gera as curvas do abraço para os dois personagens do Recanto.

Uso: blender -b --factory-startup --python scripts/blender/pair_hug.py -- src/recanto/hug-pose.json
"""
import json
import sys
from pathlib import Path

import bpy


FPS = 30
LAST = 96
TRACKS = {
    "lead": [
        (0, 0.0, 0.0), (8, 0.26, 0.015), (21, 1.0, 0.11),
        (48, 0.96, 0.085), (69, 0.98, 0.09), (84, 0.53, 0.035), (96, 0.0, 0.0),
    ],
    "follow": [
        (0, 0.0, 0.0), (10, 0.23, 0.025), (24, 1.0, 0.10),
        (49, 0.94, 0.08), (70, 0.96, 0.093), (84, 0.49, 0.03), (96, 0.0, 0.0),
    ],
}


def make_controls(scene, name, poses):
    actor = bpy.data.objects.new("Abraço " + name, None)
    scene.collection.objects.link(actor)
    for frame, reach, lean in poses:
        actor["reach"] = reach
        actor["lean"] = lean
        actor.keyframe_insert(data_path='["reach"]', frame=frame, group="Braços")
        actor.keyframe_insert(data_path='["lean"]', frame=frame, group="Tronco")
    actor.animation_data.action.name = "Recanto · Abraço · " + name
    return actor


def bake():
    scene = bpy.context.scene
    scene.render.fps = FPS
    actors = {name: make_controls(scene, name, poses) for name, poses in TRACKS.items()}
    tracks = {name: [] for name in actors}
    for frame in range(0, LAST + 1, 2):
        scene.frame_set(frame)
        for name, actor in actors.items():
            tracks[name].append([round(actor["reach"], 4), round(actor["lean"], 4)])
    return {"fps": FPS, "stride": 2, "duration": LAST / FPS, **tracks}


if __name__ == "__main__":
    output = Path(sys.argv[sys.argv.index("--") + 1])
    output.write_text(json.dumps(bake(), separators=(",", ":")) + "\n", encoding="utf-8")
