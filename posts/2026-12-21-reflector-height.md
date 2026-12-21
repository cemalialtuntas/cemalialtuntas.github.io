---
title: How a reflection measures antenna height
summary: The direct and reflected signals interfere, and the rhythm of that interference in SNR data gives the antenna's height above the surface.
order: 1
---

A geodetic GNSS antenna is designed to ignore reflections. Near the sea it cannot quite manage, and that small failure is useful: the reflected signal leaves a pattern in the signal-to-noise ratio (SNR) data that tells you how far the antenna is above the water. This post shows where the pattern comes from and how one number, the reflector height, is read from it.

If you prefer the version that moves, [GNSS-IR S01E02](https://www.youtube.com/watch?v=vjytmxJmPNg) on GNSS Nerd covers the same idea.

## Two paths, one antenna

At low elevation angles the antenna receives each signal twice: once directly from the satellite and once after a bounce off the surface below. The reflected copy travels further. For a flat, horizontal surface a distance $h$ below the antenna, the extra path is $2h \sin e$, where $e$ is the satellite's elevation angle.

That extra path becomes a phase difference between the two copies:

$$
\delta = \frac{4 \pi h}{\lambda} \sin e
$$

Here $\lambda$ is the carrier wavelength, about 19 cm for GPS L1. When $\delta$ is a whole number of cycles, the two copies add up and SNR rises; half a cycle later they partly cancel and SNR drops.

## The rhythm in the SNR

As a satellite rises, $\sin e$ grows and $\delta$ sweeps through cycle after cycle. The receiver records this as a slow oscillation riding on the SNR curve. The direct signal sets the overall shape, so the first step is to remove it: convert SNR to linear units and subtract a low-order polynomial. What is left is the interference pattern (panel a below).

Written against $\sin e$ instead of time, that pattern has a constant frequency:

$$
\delta \mathrm{SNR} = A \cos\left( \frac{4 \pi h}{\lambda} \sin e + \phi \right)
$$

The oscillation goes through $2h / \lambda$ cycles per unit of $\sin e$. A higher antenna makes a faster rhythm and a lower one a slower rhythm. The amplitude $A$ and the phase $\phi$ carry information too, about the surface itself, but this post is only after the frequency.

## From frequency to height

Find the frequency $f$, and the height follows:

$$
h = \frac{\lambda f}{2}
$$

The samples are not evenly spaced in $\sin e$, so the usual tool is the Lomb–Scargle periodogram, which copes with uneven sampling. In practice the periodogram is evaluated directly over a range of candidate heights, and the highest peak is the answer (panel b).

![Panel a: detrended SNR of one satellite arc against sine of elevation, with a fitted sinusoid. Panel b: Lomb–Scargle periodogram against reflector height, with a single peak at 4.37 m.](/assets/blog/reflector-height-snr.svg)

*Simulated GPS L1 arc from 5° to 25° elevation with noise added. (a) Detrended SNR and the sinusoid for the height found. (b) Periodogram over candidate heights; the peak is at 4.37 m.*

For a height of 4.37 m on GPS L1 the frequency is about 46 cycles per unit of $\sin e$. Between 5° and 25° elevation that is roughly 15 full oscillations, which is what panel a shows. The whole retrieval fits in a few lines:

```python
import numpy as np
from scipy.signal import lombscargle

wavelength = 0.1903  # GPS L1 carrier, metres
h_true = 4.37        # reflector height, metres

# one satellite arc from 5 to 25 degrees, unevenly spaced in sin(e)
rng = np.random.default_rng(1)
x = np.sin(np.radians(np.sort(rng.uniform(5, 25, 400))))
dsnr = np.cos(4 * np.pi * h_true / wavelength * x + 0.3) + rng.normal(0, 0.3, x.size)

heights = np.linspace(0.5, 10, 2000)          # candidate heights, metres
omega = 4 * np.pi * heights / wavelength      # angular frequency in sin(e)
power = lombscargle(x, dsnr - dsnr.mean(), omega)
print(f"h = {heights[power.argmax()]:.2f} m")
```

It prints `h = 4.37 m`. Real data are less polite than this simulation, which is why the next steps exist.

## From height to sea level

The reflector height is measured from the antenna down to the water. The antenna's own height is known from geodetic positioning, so sea level is that height minus $h$. One satellite arc gives one value; many arcs a day, from several constellations and frequencies, give a sea level time series. [Larson et al. (2013)](https://doi.org/10.1016/j.asr.2012.04.017) showed this with a single geodetic GPS receiver.

A few things make the real version harder:

- **The surface moves during an arc.** With tides, $h$ changes while the satellite rises, which shifts the peak. Retrievals over the sea correct for this rate of change.
- **Not every direction sees water.** Elevation and azimuth masks keep only the arcs whose reflections come from the sea surface ([Altuntas and Tunalıoğlu, 2023](https://doi.org/10.1007/s10291-023-01535-0)).
- **Comparison needs a common datum.** GNSS-IR and a tide gauge measure in different vertical references until they are tied together ([Altuntas et al., 2025](https://doi.org/10.1080/01490419.2024.2402008)).

Reviewer 2 will also want error bars. Those come from the spread of many arcs, not from the sharpness of a single peak.

## Takeaway

- A reflection turns SNR into an interference pattern.
- Against $\sin e$, that pattern has a constant frequency of $2h / \lambda$.
- A Lomb–Scargle periodogram finds the frequency, and $h = \lambda f / 2$.

To try this on real data, [GIRAS](https://github.com/cemalialtuntas/GIRAS-GPS-Solutions) and [gnssrefl](https://github.com/kristinemlarson/gnssrefl) both run the whole chain, from SNR files to reflector heights.

## References

- Altuntas C., Tunalıoğlu N. (2022). GIRAS: an open-source MATLAB-based software for GNSS-IR analysis. *GPS Solutions*, 26(1). [https://doi.org/10.1007/s10291-021-01201-3](https://doi.org/10.1007/s10291-021-01201-3)
- Altuntas C., Tunalıoğlu N. (2023). A systematic approach for identifying optimal azimuth and elevation angle masks in GNSS-IR: validation through a sea level experiment. *GPS Solutions*, 27. [https://doi.org/10.1007/s10291-023-01535-0](https://doi.org/10.1007/s10291-023-01535-0)
- Altuntas C., Tunalıoğlu Öcalan N., Öcalan T. (2025). Datum alignment between GNSS-IR sea level estimations and tide gauges in Türkiye: a vertical local tie approach. *Marine Geodesy*, 48(1), 2–20. [https://doi.org/10.1080/01490419.2024.2402008](https://doi.org/10.1080/01490419.2024.2402008)
- Larson K. M., Löfgren J. S., Haas R. (2013). Coastal sea level measurements using a single geodetic GPS receiver. *Advances in Space Research*, 51(8), 1301–1310. [https://doi.org/10.1016/j.asr.2012.04.017](https://doi.org/10.1016/j.asr.2012.04.017)
