# blender -b --factory-startup -P scripts/blender/make.py -- <skin> <saída sem extensão> [tamanho da textura] [amostras]
# <skin> com -m ou -f no fim: o mesmo arquivo faz a roupa dos dois corpos, build('m') e build('f').
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'skins')]
sys.dont_write_bytecode = True

import elo_kit

name, out, *rest = sys.argv[sys.argv.index('--') + 1:]
elo_kit.reset()
who = [name[-1]] if name[-2:] in ('-m', '-f') else []
importlib.import_module(name[:-2] if who else name).build(*who)
elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest))
