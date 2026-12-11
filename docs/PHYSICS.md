# PravegDynamics — Physics Specification & Approximations

> **Disclaimer:** Decision support only. Not a safety guarantee. Thermals, gusts and local conditions are not modelled. Pilot judgement and official weather briefings take priority.

---

## 1. Coordinate Projection

All internal calculations convert WGS 84 `(lat, lon)` into a local metric Cartesian plane centred on the launch point $L$ using an equirectangular projection:

$$x = (\text{lon} - \text{lon}_L) \cdot 111{,}320 \cdot \cos(\text{lat}_L)$$
$$y = (\text{lat} - \text{lat}_L) \cdot 111{,}320$$

- **Validity:** Accurate to better than $0.1\%$ for distances under $30\text{ km}$.

---

## 2. Configurable Constants (`application.yml`)

| Constant | Default | Description |
|---|---:|---|
| `margin` ($M$) | `0.8` | Planning envelope multiplier on theoretical reach |
| `clearance-m` ($C$) | `50.0` m | Minimum required vertical clearance above DEM |
| `terrain-samples` ($N$) | `100` | Number of sample points along straight glide line |
| `sim-dt` ($\Delta t$) | `1.0` s | Path simulation time step |
| `arrival-radius-m` | `20.0` m | Target arrival threshold |
| `tight-ratio-threshold` | `0.85` | **HEURISTIC** — threshold for `REACHABLE_TIGHT` |
| `max-wind-speed-ms` | `40.0` m/s | Input sanity guard |

---

## 3. Derived Quantities

Given trim airspeed $v$ ($\text{m/s}$), sink rate $s$ ($\text{m/s}$), launch MSL altitude $A_L$, and landing DEM elevation $A_T$:

- **Height above landing ground:** $h_0 = A_L - A_T$
- **Glide ratio:** $G = \dfrac{v}{s}$
- **Still-air time to ground:** $t = \dfrac{h_0}{s}$

Launch altitude must be supplied as an absolute MSL elevation and must exceed the DEM elevation at the launch point. The frontend resolves DEM elevations through `POST /api/v1/terrain/elevations` after custom coordinates or draggable markers change. The derived value $h_0$ must not be used as the launch MSL altitude.

---

## 4. Step A — Wind-Drifted Reach Circle

Let $\mathbf{w} = (w_e, w_n)$ be the wind vector *toward* which the wind blows at glide altitude.

- **Drifted circle centre:** $\mathbf{c} = L + \mathbf{w} \cdot t$
- **Reach circle radius:** $R = M \cdot v \cdot t$
- **Reach ratio:**
  $$r = \frac{\|\mathbf{T} - \mathbf{c}\|}{M \cdot v \cdot t}$$

If $r > 1.0$, the verdict is `NOT_REACHABLE` (`"Outside the wind-drifted glide circle."`).

---

## 5. Step B — Straight-Line Terrain Clearance

Let $D = \|\mathbf{T} - L\|$ be the horizontal distance from launch to landing.

For $i = 1 \dots N$, $f = i / N$, $\mathbf{p}_i = L + f(\mathbf{T} - L)$:

$$g_i = h_{\text{launch,MSL}} - \frac{f \cdot D}{G}$$

Require $g_i \ge \text{DEM}(\mathbf{p}_i) + C$ for every sample.

> **Documented Approximation:** Step B intentionally ignores wind drift along the straight line $L \to T$. This is a conservative geometric check; in a tailwind the true ground-referenced glide slope is shallower, while in a headwind Step A already contracts the reach envelope.

---

## 6. Verdict Classification

1. Step A fails ($r > 1.0$) $\rightarrow$ `NOT_REACHABLE`
2. Step B fails ($\min(g_i - \text{DEM}(\mathbf{p}_i)) < C$) $\rightarrow$ `NOT_REACHABLE`
3. $r > 0.85$ (**heuristic**, configurable via `tight-ratio-threshold`) $\rightarrow$ `REACHABLE_TIGHT`
4. Otherwise $\rightarrow$ `REACHABLE_WITH_MARGIN`

---

## 7. Path Simulation

When `includePath = true` and the verdict is reachable, a forward Euler loop runs until $h \le \text{DEM}(x,y)$, $\|\mathbf{T} - \mathbf{x}\| < 20\text{ m}$, or $100{,}000$ steps:

1. $\mathbf{u} = \dfrac{\mathbf{T} - \mathbf{x}}{\|\mathbf{T} - \mathbf{x}\|}$
2. $\mathbf{v}_a = v \mathbf{u} - \mathbf{w}$, normalised so $\|\mathbf{v}_a\| = v$
3. $\mathbf{v}_g = \mathbf{v}_a + \mathbf{w}$
4. $\mathbf{x} \leftarrow \mathbf{x} + \mathbf{v}_g \Delta t$, $h \leftarrow h - s \Delta t$

The resulting trajectory is uniformly downsampled to at most $500$ points.
