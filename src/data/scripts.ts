// Code samples listed on /scripts. `key` points to pd.scripts.<key> for the
// translated title; untranslated names (function names) have no key.
export interface CodeSample {
  name: string
  key?: string
  lang: 'python' | 'lua' | 'minecraft'
  code: string
}

export const samples: CodeSample[] = [
  {
    name: "numeroANombre",
    lang: "python",
    code: "millones = [\n  ('sextillónes',   1000000000000000000),\n  ('quintillónes',  1000000000000000),\n  ('trillones',     1000000000000),\n  ('billónes',      1000000000),\n  ('millones',      1000000),\n  ('mil',           1000),\n]\ncientos = [\n  ('novecientos', 900), ('ochocientos', 800), ('setecientos', 700),\n  ('seiscientos', 600), ('quinientos', 500),  ('cuatroscientos', 400),\n  ('trescientos', 300), ('doscientos', 200),  ('ciento', 100),\n  ('noventa', 90),      ('ochenta', 80),       ('setenta', 70),\n  ('sesenta', 60),      ('cincuenta', 50),     ('cuarenta', 40),\n  ('treinta', 30),      ('veinte', 20),        ('diecinueve', 19),\n  ('dieciocho', 18),    ('diecisiete', 17),    ('dieciseis', 16),\n  ('quince', 15),       ('catorce', 14),       ('trece', 13),\n  ('doce', 12),         ('once', 11),          ('diez', 10),\n]\nunidades = [\n  ('nueve', 9), ('ocho', 8), ('siete', 7), ('seis', 6), ('cinco', 5),\n  ('cuatro', 4), ('tres', 3), ('dos', 2),  ('uno', 1),\n]\n\ndef name999(num):\n  r = \"\"\n  while num > 0 and num < 1000000000000000000:\n    if num == 100:\n      r += \"cien \"; num -= 100\n    if num >= 10:\n      for n, v in cientos:\n        while num >= v:\n          r += f\"{n} \"; num -= v\n    if r != \"\" and num < 10 and num != 0:\n      r += \"y \"\n    if num < 10:\n      for n, v in unidades:\n        while num >= v:\n          r += f\"{n} \"; num -= v\n  return r\n\ndef numeroANombre(num):\n  r = \"\"\n  while num > 0:\n    for n, v in millones:\n      if num > v:\n        auxnum = int(num / v)\n        num -= auxnum * v\n        r += f\"{name999(auxnum)}{n} \"\n    else:\n      r += name999(num); num -= num\n  return r\n\nprint(numeroANombre(241374))",
  },
  {
    name: "esPrimo",
    lang: "python",
    code: "import math\n\ndef esPrimo(n):\n  if n == 2 or n == 3 or n == 5:\n    return True\n  elif n == 1 or n == 4 or n % 5 == 0 or n % 2 == 0:\n    return False\n  else:\n    d = 5\n    r = math.isqrt(n)\n    while d <= r and n % d != 0:\n        d += 2\n    return d > r",
  },
  {
    name: "naturalARomano",
    lang: "python",
    code: "def naturalARomano(num):\n    values = [\n        (1000000, 'm'), (900000, 'cm'), (500000, 'd'), (400000, 'cd'),\n        (100000, 'c'), (90000, 'xc'), (50000, 'l'), (40000, 'xl'),\n        (10000, 'x'), (9000, 'ix'), (5000, 'v'), (4000, 'iv'),\n        (1000, 'M'), (900, 'CM'), (500, 'D'), (400, 'CD'),\n        (100, 'C'), (90, 'XC'), (50, 'L'), (40, 'XL'),\n        (10, 'X'), (9, 'IX'), (5, 'V'), (4, 'IV'), (1, 'I'),\n    ]\n    romano, auxnum = \"\", num\n    while num > 0:\n       for i, r in values:\n          while num >= i:\n             romano += r; num -= i\n    print(f\"{auxnum} en numeros romanos es: {romano}\")",
  },
  {
    name: "Tablas de multiplicar",
    key: "tablasMultiplicar",
    lang: "python",
    code: "def cen(s):\n    t = 15 - len(s)\n    sp = \" \" * t\n    return f\"{s}{sp}\"\n\ndef tab(a, b):\n    for f in range(a, b + 1):\n      print(cen(f\"Tabla del {f}\"), end=(\"\"))\n    print()\n    for f in range(1, 10):\n     for c in range(a, b + 1):\n       print(cen(f\"{c} x {f} = {c*f}\"), end=(\"\"))\n     print()\n\ntab(1, 4)\nprint()\ntab(5, 9)",
  },
  {
    name: "Triángulo numérico",
    key: "trianguloNumerico",
    lang: "python",
    code: "n = int(input(\"Ingrese el número: \"))\nfor f in range(1, n+1):\n  if n > 9:\n    if len(str(f)) == 1:\n      for _ in range(2*n-f-10): print(\" \", end=(\"\"))\n    else:\n      for _ in range(n-f): print(\"  \", end=(\"\"))\n  else:\n    for _ in range(n-f): print(\" \", end=(\"\"))\n  for a in range(1, f+1): print(a, end=(\"\"))\n  for d in range(f-1, 0, -1): print(d, end=(\"\"))\n  print()",
  },
  {
    name: "Máxima suma de subvector contiguo",
    key: "maxSubarray",
    lang: "python",
    code: "x = [31, -41, 59, 26, -53, 58, 97, -93, -23, 84]\nn = len(x)\nsum, res, ma = 0, 0, 0\nfor i in range(n):\n  ma = max(ma + x[i], 0)\n  res = max(res, ma)\nprint(res)",
  },
  {
    name: "Hilo bajo bloques de gravedad",
    key: "gravityThread",
    lang: "lua",
    code: "local gravity_blocks = {\n    blocks.sand, blocks.red_sand, blocks.gravel, blocks.anvil,\n    blocks.chipped_anvil, blocks.damaged_anvil, blocks.dragon_egg,\n    blocks.scaffolding,\n    blocks.white_concrete_powder, blocks.orange_concrete_powder,\n    blocks.magenta_concrete_powder, blocks.light_blue_concrete_powder,\n    blocks.yellow_concrete_powder, blocks.lime_concrete_powder,\n    blocks.pink_concrete_powder,  blocks.gray_concrete_powder,\n    blocks.light_gray_concrete_powder, blocks.cyan_concrete_powder,\n    blocks.purple_concrete_powder, blocks.blue_concrete_powder,\n    blocks.brown_concrete_powder, blocks.green_concrete_powder,\n    blocks.red_concrete_powder,   blocks.black_concrete_powder,\n}\n\nlocal function put_here(this, top)\n    for i, j in ipairs(gravity_blocks) do\n        if top == j and this == blocks.air then return true end\n    end\n    return false\nend\n\nif put_here(getBlock(x, y, z), getBlock(x, y + 1, z)) then\n    return blocks.tripwire\nend",
  },
  {
    name: "Ajedrez tridimensional",
    key: "chess3d",
    lang: "lua",
    code: "if getBlock(x,y,z) == blocks.obsidian and (x + y + z) % 2 == 0 then\n    setBlock(x,y,z, blocks.air)\nend",
  },
  {
    name: "Construir edificio",
    key: "buildBuilding",
    lang: "lua",
    code: "local config = {\n    width = 10, length = 10, height = 5, n_floors = 1,\n    m_wall   = \"minecraft:quartz_block\",\n    m_window = \"minecraft:glass\",\n    m_floor  = \"minecraft:dark_oak_planks\",\n    m_roof   = \"minecraft:stone_bricks\",\n    m_door   = \"minecraft:oak_door\",\n    with_windows = true, with_balconies = false, flat_roof = false,\n}\n\nlocal function fill(x1,y1,z1, x2,y2,z2, block)\n    for x=x1,x2 do for y=y1,y2 do for z=z1,z2 do\n        setBlock(x,y,z,block)\n    end end end\nend\n\nlocal function createHollowWall(x1,y1,z1, x2,y2,z2, block)\n    fill(x1,y1,z1, x2,y2,z1, block)\n    fill(x1,y1,z2, x2,y2,z2, block)\n    fill(x1,y1,z1, x1,y2,z2, block)\n    fill(x2,y1,z1, x2,y2,z2, block)\nend\n\nfunction buildBuilding()\n    local x1, z1 = x, z\n    local x2, z2 = x+config.width-1, z+config.length-1\n    for floor = 0, config.n_floors-1 do\n        local yb = y + floor*config.height\n        local yc = yb + config.height - 1\n        fill(x1,yb,z1, x2,yb,z2, config.m_floor)\n        createHollowWall(x1,yb+1,z1, x2,yc-1,z2, config.m_wall)\n        if floor == 0 then\n            local xd = x1 + math.floor(config.width/2)\n            setBlock(xd,yb+1,z1, config.m_door..\"[half=lower,facing=south]\")\n            setBlock(xd,yb+2,z1, config.m_door..\"[half=upper,facing=south]\")\n        end\n        fill(x1+1,yc,z1+1, x2-1,yc,z2-1, config.m_floor)\n    end\n    local yr = y + config.n_floors*config.height\n    if config.flat_roof then\n        fill(x1,yr,z1, x2,yr,z2, config.m_roof)\n    else\n        for i=0,math.floor(config.length/2) do\n            local zo = z1+i\n            if zo <= z2-i then\n                fill(x1,yr+i,zo, x2,yr+i,z2-i, config.m_roof)\n            end\n        end\n    end\nend\nbuildBuilding()",
  },
  {
    name: "Espada Golpeo 255",
    key: "swordSmite",
    lang: "minecraft",
    code: "/give @s netherite_sword[enchantments={\"minecraft:smite\":255}]",
  },
  {
    name: "Espada Filo 255",
    key: "swordSharpness",
    lang: "minecraft",
    code: "/give @s netherite_sword[enchantments={\"minecraft:sharpness\":255}]",
  },
]
