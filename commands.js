/* Shared by the browser demo and a future server-side TikTok adapter. */
(function (root) {
  const normalize = value => String(value).normalize('NFKC').toLowerCase().replace(/ı/g,'i').normalize('NFD').replace(/\p{M}/gu,'').trim();
  const verbs = {
    vote: ['oy','vote','votar','voto','pilih'],
    downvote: ['eksi','downvote','restar','reduzir','kurangi'],
    paint: ['boya','paint','pintar','pinta','warnai']
  };
  const countries = {
    tr:['tr','turkiye','türkiye','turkey','turquia','turki','🇹🇷'],
    br:['br','brazil','brasil','brezilya','🇧🇷'],
    us:['us','usa','abd','united states','estados unidos','amerika serikat','🇺🇸'],
    id:['id','indonesia','endonezya','🇮🇩'],
    jp:['jp','japan','japonya','japon','japao','jepang','🇯🇵'],
    de:['de','germany','almanya','alemania','alemanha','jerman','🇩🇪']
  };
  const colors = {
    blue:['blue','mavi','azul','biru'],green:['green','yesil','yeşil','verde','hijau'],
    yellow:['yellow','sari','sarı','amarillo','amarelo','kuning'],red:['red','kirmizi','kırmızı','rojo','vermelho','merah'],
    pink:['pink','pembe','rosa','merah muda'],purple:['purple','mor','morado','roxo','ungu'],
    white:['white','beyaz','blanco','branco','putih'],black:['black','siyah','negro','preto','hitam']
  };
  function lookup(table,value){return Object.keys(table).find(key=>table[key].some(alias=>normalize(alias)===normalize(value)));}
  function parseCommand(input,{width=64,height=48,targets=countries}={}) {
    if(typeof input!=='string'||input.length>200)return null;
    const match=normalize(input).match(/^!([^\s]+)\s+(.+)$/u);
    if(!match)return null;
    const action=lookup(verbs,match[1]);
    if(action==='vote'||action==='downvote'){
      const target=lookup(targets,match[2]);return target?{action,target}:null;
    }
    if(action==='paint'){
      const args=match[2].match(/^(\d+)\s+(\d+)\s+(.+)$/u);if(!args)return null;
      const x=Number(args[1]),y=Number(args[2]),color=lookup(colors,args[3]);
      return Number.isSafeInteger(x)&&Number.isSafeInteger(y)&&x<width&&y<height&&color?{action,x,y,color}:null;
    }
    return null;
  }
  const api={parseCommand,normalize,verbs,countries,colors};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GameCommands=api;
})(typeof globalThis!=='undefined'?globalThis:this);
