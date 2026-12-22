// Original 24×24 desktop artwork, drawn on a pixel grid.
const ink = '#263747'
function drawIcon(id) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 24
  const ctx = canvas.getContext('2d')
  const rect = (x,y,w,h,color) => { ctx.fillStyle=color; ctx.fillRect(x,y,w,h) }
  const poly = (color,...points) => {
    ctx.fillStyle=color; ctx.beginPath()
    points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y))
    ctx.closePath(); ctx.fill()
  }
  const screen = color => {
    rect(2,3,20,15,ink); rect(3,4,18,13,'#b7c1ba')
    rect(5,5,14,10,color); rect(10,18,4,3,'#6b7c81'); rect(6,21,12,2,ink)
    rect(5,5,14,1,'#d4e7e6')
  }
  const paper = color => {
    poly(ink,[4,1],[15,1],[21,7],[21,23],[4,23])
    poly(color,[5,2],[14,2],[20,8],[20,22],[5,22])
    rect(14,2,1,6,'#889c9c'); rect(15,7,5,1,'#889c9c')
    for(let y=10;y<19;y+=3)rect(7,y,10,1,'#89938a')
  }
  switch(id) {
    case 'file_explorer':
      rect(1,5,22,17,ink); rect(2,3,9,4,ink); rect(3,4,7,3,'#f5d16c')
      rect(2,6,20,15,'#d6a13d'); rect(3,7,18,3,'#ffe198')
      poly('#edbc51',[2,10],[23,10],[20,21],[2,21]); rect(3,11,18,1,'#fff0b2')
      break
    case 'ai_interviewer':
      screen('#423d73'); rect(7,7,10,5,'#d9d1ef'); rect(8,8,8,3,'#8b79be')
      rect(9,9,2,1,'#f5eafe'); rect(13,9,2,1,'#f5eafe'); rect(10,13,4,1,'#e7c982')
      break
    case 'multimodal_ai':
      screen('#2a625b')
      for(const [x,h] of [[6,2],[8,5],[10,8],[12,4],[14,7],[16,3]])rect(x,10-Math.floor(h/2),1,h,'#9be2bc')
      break
    case 'BlindNav':
      poly(ink,[1,10],[6,5],[12,3],[18,5],[23,10],[18,16],[12,19],[6,16])
      poly('#d3e0d8',[3,10],[7,6],[12,5],[17,6],[21,10],[17,15],[12,17],[7,15])
      rect(9,6,6,10,'#438f9a'); rect(10,8,4,5,ink); rect(10,8,2,2,'#fbf4df')
      break
    case 'movie_digger':
      rect(2,3,20,19,ink); rect(4,4,16,16,'#ac5d48')
      for(const x of [3,19])for(let y=5;y<21;y+=4)rect(x,y,2,2,'#f4e6c8')
      poly('#f8d591',[9,7],[16,12],[9,17]); rect(3,2,18,2,'#ebc074')
      break
    case 'glyph':
      poly(ink,[12,1],[21,10],[16,20],[12,23],[8,20],[3,10])
      poly('#aab8ca',[12,3],[19,10],[14,19],[12,21],[5,10])
      rect(11,8,2,5,ink); rect(11,13,2,7,ink); rect(9,6,6,2,'#e3e9dd')
      break
    case 'receipt':
      paper('#f1e8c9'); rect(7,4,6,4,'#448c6b'); rect(8,5,4,1,'#d8f4de')
      rect(8,19,8,2,'#6e9d76'); break
    case 'combat':
      poly(ink,[1,1],[6,2],[21,17],[23,19],[19,23],[17,21],[2,6])
      poly('#d6dfe2',[2,2],[5,3],[20,18],[18,20],[3,5])
      poly(ink,[23,1],[22,6],[7,21],[5,23],[1,19],[3,17],[18,2])
      poly('#bfcdcd',[22,2],[21,5],[6,20],[4,18],[19,3])
      rect(3,16,4,2,'#b9894b'); rect(17,16,4,2,'#b9894b'); break
    case 'rag':
      for(const [x,y,color] of [[3,4,'#736b9e'],[5,10,'#3c8990'],[2,16,'#b07b43']]){
        rect(x,y,18,6,ink); rect(x+1,y+1,16,4,color); rect(x+4,y+4,12,1,'#eee9c9')
      } break
    case 'echo':
      rect(8,2,8,13,ink); rect(9,3,6,11,'#70acbe')
      for(const y of [5,8,11])rect(10,y,4,1,'#d5e9e3')
      rect(5,9,2,8,ink); rect(17,9,2,8,ink); rect(7,16,10,2,ink)
      rect(11,18,2,4,'#7893a0'); rect(7,22,10,1,ink); break
    case 'aws_badges':
      poly(ink,[1,12],[5,8],[8,8],[9,4],[16,3],[21,8],[23,12],[23,18],[1,18])
      poly('#e1ecea',[2,12],[6,9],[10,9],[11,5],[16,5],[20,9],[22,12],[22,17],[2,17])
      rect(6,18,12,2,'#cf9a4b'); rect(9,20,6,1,'#bf7c3a'); break
    case 'certs':
      paper('#ecddbc'); rect(13,15,9,7,ink); rect(14,14,7,7,'#b1884d')
      rect(16,16,3,3,'#f2d77c'); rect(15,21,2,2,'#a94c43'); rect(19,21,2,2,'#a94c43'); break
    case 'ribbon_journey':
      poly(ink,[1,5],[8,2],[15,5],[23,2],[23,20],[15,23],[8,20],[1,23])
      poly('#c0d5a2',[2,6],[8,3],[8,19],[2,21]);poly('#dce6bc',[9,4],[15,6],[15,21],[9,19])
      poly('#9fc1a0',[16,6],[22,4],[22,19],[16,21]);rect(4,10,3,2,'#6193a6');rect(7,12,6,2,'#6193a6')
      rect(13,14,6,2,'#6193a6');rect(18,9,2,3,'#ab4b3f');break
    case 'github':
      screen('#263b45'); poly('#9ed3b6',[6,8],[9,6],[10,7],[8,9],[10,11],[9,12],[6,10])
      poly('#9ed3b6',[18,8],[15,6],[14,7],[16,9],[14,11],[15,12],[18,10]); rect(10,13,4,1,'#b7d7bb'); break
    case 'linkedin':
      rect(7,2,10,6,ink);rect(9,3,6,3,'#acb2a6')
      rect(1,7,22,15,ink);rect(2,8,20,13,'#397b9b');rect(3,9,18,5,'#65a4b8')
      rect(10,12,4,5,'#eed397');rect(11,13,2,2,'#b5814c');break
    case 'mail':
      rect(1,4,22,17,ink);rect(2,5,20,15,'#eee7ca')
      poly('#b0b9ad',[2,19],[12,10],[22,19]);poly('#d7ddce',[2,6],[12,15],[22,6])
      poly('#fff7db',[3,6],[21,6],[12,13]);rect(10,12,4,3,'#b2604e');break
    case 'claw':
      rect(3,1,18,22,ink);rect(4,2,16,20,'#bd725d');rect(6,3,12,12,'#cce7e4')
      rect(11,3,2,5,ink);rect(8,8,8,2,'#8b9fa4');rect(8,10,2,3,'#6b7e83');rect(14,10,2,3,'#6b7e83')
      rect(7,12,3,2,'#d7a35a');rect(15,12,2,2,'#b2739e');rect(5,16,14,3,'#e9c179')
      rect(7,17,2,1,'#3a5361');rect(15,17,2,1,'#a3483f');rect(8,20,8,2,ink);break
    case 'assistant':
      poly(ink,[2,3],[22,3],[22,17],[11,17],[5,22],[5,17],[2,17])
      poly('#62989a',[3,4],[21,4],[21,16],[10,16],[6,20],[6,16],[3,16])
      rect(6,8,3,3,'#f2f2da');rect(11,8,3,3,'#f2f2da');rect(16,8,3,3,'#f2f2da');break
    case 'notes':
      paper('#f9eacb');poly(ink,[15,22],[12,19],[20,7],[23,10]);poly('#d7a94c',[15,20],[13,19],[20,8],[22,10]);break
    case 'album':
      rect(1,3,22,19,ink);rect(2,4,20,17,'#e9e1c2');rect(4,6,16,12,'#729fb8')
      rect(15,7,3,3,'#f5d388');poly('#8f9a83',[4,18],[10,10],[14,15],[17,12],[20,18]);break
    default:
      rect(9,1,6,22,ink);rect(1,9,22,6,ink);rect(4,4,16,16,ink)
      rect(10,2,4,20,'#a5b5b3');rect(2,10,20,4,'#a5b5b3');rect(5,5,14,14,'#92a6a8')
      rect(8,8,8,8,ink);rect(10,10,4,4,'#d5e1d3');break
  }
  return canvas
}

const icons = new Map()
export function pixelIcon(id) {
  if (!icons.has(id)) {
    const canvas = drawIcon(id)
    icons.set(id,{canvas,src:canvas.toDataURL()})
  }
  return icons.get(id)
}
