import { Box3 } from 'three';
export const HOUSE_CLEARANCE = 1.2;
export function houseBounds(houses) {
  return houses.map(house => {
    house.updateWorldMatrix(true,true);
    return new Box3().setFromObject(house,true).expandByScalar(HOUSE_CLEARANCE);
  });
}
export function propFits(object, bounds) {
  object.updateWorldMatrix(true,true);
  const box=new Box3().setFromObject(object,true);
  return !bounds.some(house=>house.intersectsBox(box));
}
