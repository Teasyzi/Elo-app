# blender -b --factory-startup -P scripts/blender/make.py -- <skin> <saída sem extensão> [tamanho da textura] [amostras]
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'skins')]
sys.dont_write_bytecode = True

import elo_kit

name, out, *rest = sys.argv[sys.argv.index('--') + 1:]
elo_kit.reset()
importlib.import_module(name).build()
elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest))
