---
title: Where does the reflection actually come from?
summary: Not from a single point but from an elongated patch of ground, the first Fresnel zone, which moves closer and shrinks as the satellite rises.
draft: true
---

The [first post](/blog/reflector-height/) treated the reflection as if it came from one point on the ground. That was a useful simplification, and like most useful simplifications it is wrong in an interesting way. The reflected signal comes from a patch of ground, and where that patch sits decides what GNSS-IR actually measures: water or a car park, fresh snow or a ploughed path.

This post shows where the patch is, how it moves during a satellite pass, and how it grows with the height of the antenna. At the end there is a map to play with.

## The specular point

For a flat surface, the reflection that reaches the antenna obeys the mirror rule: it leaves the ground at the same angle it arrived. The point where that happens is the specular point. For an antenna at height $h$ and a satellite at elevation angle $e$, it lies in the direction of the satellite, at a horizontal distance of

$$
R = \frac{h}{\tan e}
$$

from the foot of the antenna. Low satellites reflect far away; high satellites reflect close by.

![Side view of a GNSS antenna at height h above the ground, a satellite at elevation e, the direct signal, the signal reflected at the specular point, and the first Fresnel zone around that point.](/assets/blog/fresnel-zone-geometry.svg)

*The direct and reflected signals. The reflection is centred on the specular point but comes from the whole first Fresnel zone (not to scale).*

## A point is not enough

A signal is a wave, and a wave does not reflect from a single point. Ground near the specular point also sends energy to the antenna, along slightly longer paths. Where the extra path is less than half a wavelength, these contributions arrive roughly in step with the specular one and add up. That region is the first Fresnel zone, and on a flat surface it is an ellipse.

With $d = \lambda / 2$, the ellipse has a semi-minor axis $b$ across the satellite's direction and a semi-major axis $a$ along it ([Larson and Nievinski, 2013](https://doi.org/10.1007/s10291-012-0259-7)):

$$
b = \sqrt{\frac{2 d h}{\sin e} + \left(\frac{d}{\sin e}\right)^2}, \qquad a = \frac{b}{\sin e}
$$

Its centre sits a little beyond the specular point, at $R + d \cos e / \sin^2 e$. The $1 / \sin e$ terms are the whole story: at low elevation the zone is long and thin, and it gets rounder as the satellite climbs.

For the 4.37 m antenna of the first post and GPS L1:

| Elevation | Zone from the antenna (m) | Length (m) | Width (m) |
|---|---|---|---|
| 5° | 24.8 to 100.0 | 75.2 | 6.6 |
| 10° | 14.9 to 40.9 | 26.0 | 4.5 |
| 15° | 10.6 to 24.8 | 14.1 | 3.7 |
| 25° | 6.5 to 13.2 | 6.7 | 2.8 |

## Watching a satellite rise

During one pass, the satellite climbs from the elevation mask upwards and the zone slides towards the antenna while it shrinks. One arc therefore samples a strip of ground, not a spot.

![Animation: as a satellite rises from 5 to 25 degrees, the specular point and the first Fresnel zone move towards the antenna and shrink, shown in a side view and a top view.](/assets/blog/fresnel-zone-rising-satellite.svg)

*One satellite rising from 5° to 25° and setting again. Left: side view with the vertical scale stretched four times. Right: the same zone from above, to scale; the dashed outlines mark 5°, 10°, 15°, 20° and 25°.*

This is also why the elevation range matters as much as the azimuth. Most of the ground an arc sees lies in its lowest few degrees, because that is where the zone is longest.

## Higher antenna, bigger footprint

The distance to the zone grows in proportion to $h$, but its size grows only with about $\sqrt{h}$. Doubling the antenna height pushes the zone twice as far out and makes it about 1.4 times longer. A tall antenna on a cliff sees far out to sea; a short one on a pier sees the water next to the pier.

![Chart of the near and far edge of the first Fresnel zone against satellite elevation, for reflector heights of 2, 5 and 20 metres, on a logarithmic distance axis.](/assets/blog/fresnel-zone-extent.svg)

*Near and far edge of the first Fresnel zone for three reflector heights, GPS L1. Note the logarithmic distance axis.*

## On a map

Here are the zones for an example antenna on the coast, every 20° of azimuth and for five elevation angles. Move the slider to change the reflector height; the map zooms out when you let go.

<div class="fresnel-map" data-lat="40.9629" data-lon="29.0589" data-h="4.37" data-az-step="20">
<p class="fm-fallback">This map needs JavaScript. The chart above shows the same zones as numbers.</p>
</div>

*Example location, not a real station. First Fresnel zones for GPS L1 on a flat surface; map data © OpenStreetMap contributors.*

Two things stand out on the map. Towards the land, the zones fall on buildings and roads, so those azimuths are of no use for sea level. And at 5° the zones reach a long way out, so a pier, a moored boat or a breakwater there will turn up in the data.

## Why it matters

In practice, the zones decide which arcs to keep:

- **Azimuth mask:** keep only the directions whose zones lie on the surface you want to measure.
- **Elevation mask:** a low minimum elevation reaches further and gives longer arcs, but also brings in more of whatever lies far away. A high maximum keeps the zone close but shortens the arc.
- **Surface:** the zone should be a single kind of surface. Half water and half quay is not a sea level measurement; it is an argument.

[Altuntas and Tunalıoğlu (2023)](https://doi.org/10.1007/s10291-023-01535-0) describe a systematic way to choose both masks for a sea level site. The Fresnel zone is also a simplification: rough water and uneven ground spread the reflection further. As a first guide to where an antenna is looking, it works well.

## Takeaway

- The reflection comes from the first Fresnel zone, an ellipse around the specular point at $R = h / \tan e$.
- As a satellite rises, the zone moves towards the antenna and shrinks; low elevations see the most ground.
- The distance scales with $h$, the size with roughly $\sqrt{h}$.
- Masks are chosen so that the zones fall on the surface being measured.

[gnssrefl](https://github.com/kristinemlarson/gnssrefl) can draw these zones for a real station, and [GNSS-IR S01E01](https://www.youtube.com/watch?v=AD2mCFUtQ2w) shows what a single antenna can measure.

## References

- Altuntas C., Tunalıoğlu N. (2023). A systematic approach for identifying optimal azimuth and elevation angle masks in GNSS-IR: validation through a sea level experiment. *GPS Solutions*, 27. [https://doi.org/10.1007/s10291-023-01535-0](https://doi.org/10.1007/s10291-023-01535-0)
- Larson K. M., Nievinski F. G. (2013). GPS snow sensing: results from the EarthScope Plate Boundary Observatory. *GPS Solutions*, 17(1), 41–52. [https://doi.org/10.1007/s10291-012-0259-7](https://doi.org/10.1007/s10291-012-0259-7)
