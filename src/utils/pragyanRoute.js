import { CatmullRomCurve3, Curve, Vector3 } from 'three'
import { groundHeight } from './lunarTerrain.js'

// Typical driving speed reported by the ISRO navigation team, in metres per second.
export const PRAGYAN_SPEED = .01

export const landingSite = {x:-59.3, z:10.4, yaw:1.61}
const waypoints = [[-14.7, 6.7], [-15.6, 5.65], [-16.9, 5.84], [-17.65, 7], [-16.7, 8.16], [-15.37, 8.3], [-14.3, 7.64]]
  .map(([x,z])=>[x+landingSite.x+18.8,z+landingSite.z-9.9])
const track = new CatmullRomCurve3(waypoints.map(([x, z]) => new Vector3(x, 0, z)), true)

class SurfaceRoute extends Curve {
  getPoint(t, point = new Vector3()) {
    track.getPoint(t, point)
    point.y = groundHeight(point.x, point.z)
    return point
  }
}

export const pragyanRoute = new SurfaceRoute()
pragyanRoute.arcLengthDivisions = 1200
export const routeLength = pragyanRoute.getLength()
