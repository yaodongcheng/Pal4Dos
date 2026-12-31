// Use the original Magic table in both the battle package and the offline UI review.
// Known IDs belong to one reader. Inventory ownership is checked at the transaction boundary.
export function spellStudy(id,known,remaining,sources){
 const d=sources[id],spent=[0,0,0,0,0]
 for(const key of known){
  const other=sources[key]
  if(other)spent[other.element]+=other.points
 }
 const invested=spent[d.element],missing=[]
 if(known.has(id))missing.push('已学会')
 else{
  if(d.parent&&!known.has(d.parent))missing.push('需先学会'+sources[d.parent].name)
  if(invested<d.totalPoints)missing.push('水火雷风土'[d.element]+'系尚差 '+(d.totalPoints-invested)+' 点')
  if(remaining<d.points)missing.push('还差 '+(d.points-remaining)+' 仙灵点')
 }
 return {spent,invested,missing,price:d.points,threshold:d.totalPoints,parent:d.parent?sources[d.parent].name:''}
}
