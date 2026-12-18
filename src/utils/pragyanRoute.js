import { CatmullRomCurve3, Curve, Vector3 } from 'three'
import { groundHeight } from './lunarTerrain.js'

// Typical driving speed reported by the ISRO navigation team, in metres per second.
export const PRAGYAN_SPEED = .01

const waypoints = [[-4.1, 9.26], [-4.86, 8.59], [-6.03, 8.68], [-6.34, 9.52], [-5.74, 10.55], [-4.55, 10.49], [-3.64, 10.02]]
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
