// Picture library and starter content.
// Item format: "emoji[+badge] Text: extra, search, words"

const TOPICS = [
  ["🚽", "Toa & hygien", `
    🚽 Gå på toa: toalett, kissa, bajsa, potta
    👖+⬇️ Dra ner byxorna
    🚽+🧒 Sätt dig på toan
    🚽+💦 Kissa
    🚽+💩 Bajsa
    🧻 Torka dig: toapapper
    🚽+🌊 Spola
    👖+⬆️ Dra upp byxorna
    💪 Dra upp ärmarna
    🚰 Blöt händerna: kran, vatten
    🧼 Tvål: tvätta händerna
    🫧 Gnugga händerna: tvätta
    💦 Skölj händerna
    🤲+🧻 Torka händerna: handduk
    🪥 Borsta tänderna: tandborste
    🦷 Tänderna: tandkräm
    🛁 Bada: badkar
    🚿 Duscha: dusch
    🧴 Tvätta håret: schampo
    🪮 Kamma håret: borsta håret, borste
    🤧 Snyta dig: näsduk, snuva
    🧷 Byta blöja: blöja
    ✂️ Klippa naglarna: naglar
    🧴+☀️ Solkräm: smörja in
    🪞 Titta i spegeln: spegel`],
  ["👕", "Kläder", `
    👕 Klä på dig: tröja, kläder
    👕+⬇️ Klä av dig
    👕 Tröja: t-shirt
    👖 Byxor
    🩳 Shorts: kortbyxor
    👗 Klänning
    🩲 Kalsonger: trosor, underkläder
    🧦 Strumpor: sockor
    👟 Skor: gympaskor
    👢 Stövlar: gummistövlar
    🥾 Kängor: vinterskor
    🩴 Sandaler: tofflor
    🧥 Jacka
    🧥+❄️ Vinterjacka: täckjacka
    👖+❄️ Täckbyxor: överdragsbyxor
    🧥+🌧️ Regnjacka: regnkläder
    👖+🌧️ Regnbyxor: regnkläder
    🧣 Halsduk: tub
    🧤 Vantar: handskar
    🧢 Mössa: keps
    👒 Solhatt: hatt
    🩱 Baddräkt: badkläder, badbyxor
    👕+🌙 Pyjamas: nattlinne
    🦺 Reflexväst: väst
    ⛑️ Hjälm: cykelhjälm
    🕶️ Solglasögon: glasögon
    🧺 Smutsiga kläder: tvätt`],
  ["🍽️", "Mat & dryck", `
    🥣 Frukost: gröt, flingor
    🍽️ Lunch: äta
    🍎 Mellanmål: frukt
    🍝 Middag: kvällsmat
    🥪 Smörgås: macka
    🍞 Bröd
    🥛 Mjölk
    🚰 Vatten: dricka
    🧃 Juice: saft
    🍌 Banan
    🍏 Äpple
    🍐 Päron
    🍊 Apelsin
    🍓 Jordgubbar: bär
    🍇 Vindruvor
    🥕 Morot: grönsaker
    🥒 Gurka
    🍅 Tomat
    🥔 Potatis
    🍚 Ris
    🍝 Pasta: spaghetti, makaroner
    🍲 Soppa
    🧆 Köttbullar
    🌭 Korv
    🐟 Fisk
    🥚 Ägg
    🧀 Ost
    🍕 Pizza
    🥞 Pannkakor
    🍦 Glass
    🍪 Kaka: kex
    🍬 Godis
    🍿 Popcorn`],
  ["🍴", "Måltid", `
    🍽️ Äta
    🥤 Dricka
    🪑 Sitt vid bordet: sitta, stol
    🍴 Duka bordet: duka, bestick
    🍽️+🧽 Duka av
    🥄 Sked
    🍴 Gaffel
    🥣 Tallrik: skål
    🥛 Glas: mugg
    🧻 Servett
    🍽️+👐 Ta mat: lägga upp
    🙋 Mer, tack: mera
    😌 Jag är mätt: mätt
    😋 Gott
    🙏 Tack för maten: tack
    ⏳ Vänta
    🧽 Torka bordet: disktrasa`],
  ["🧹", "Städa & hemma", `
    🧸+📦 Plocka undan leksakerna: städa, leksaker
    📦 Lägg i lådan: låda
    📚 Böckerna i hyllan: hylla
    👕+🧺 Kläderna i tvättkorgen: tvätt
    🛏️ Bädda sängen: säng
    🧹 Sopa: städa
    🧹+⚡ Dammsuga: dammsugare
    🧽 Torka av
    🗑️ Slänga skräp: soptunna
    ♻️ Sortera: återvinning
    🍽️+💦 Diska: disk
    🫙 Diskmaskinen
    🧺 Tvätta kläder: tvättmaskin
    🌱 Vattna blommorna: blommor
    🐶+🥣 Mata djuret: mata
    🛋️ Soffan
    🚪 Stänga dörren: dörr
    💡 Släcka lampan: lampa`],
  ["🎒", "Gå hemifrån & utflykter", `
    🎒 Packa ryggsäcken: väska
    🥪+🎒 Matsäck
    🧴+💧 Vattenflaska
    🚪 Gå ut: dörr
    🔑 Låsa dörren: nyckel
    🚗 Åka bil: bil
    💺 Bilbarnstol: säkerhetsbälte
    🚌 Åka buss: buss
    🚆 Åka tåg: tåg
    🚇 Tunnelbana
    🚲 Cykla: cykel
    🚶 Gå: promenad
    🤝 Hålla handen
    🚸 Gå över gatan: övergångsställe
    🚦 Vänta på grönt: trafikljus
    🛝 Lekparken: rutschkana
    🌳 Skogen: träd
    🏖️ Stranden: strand, sand
    🏊 Badhuset: simma
    🐘 Djurparken: zoo
    🏛️ Museum
    📚 Biblioteket
    🛒 Affären: handla
    🍔 Restaurang: äta ute
    🎡 Nöjesfält: tivoli
    ⛺ Tälta
    🔥 Grilla: grill
    🦆 Mata ankorna: ankor
    🎫 Biljett
    🏠 Gå hem: hem`],
  ["⚽", "Lek & aktiviteter", `
    🧸 Leka: leksaker
    🧩 Pussla: pussel
    🧱 Bygga: lego, klossar
    🎲 Spela spel: sällskapsspel
    🎨 Måla
    🖍️ Rita: kritor
    ✂️ Klippa: pyssel
    📖 Läsa bok: bok, saga
    🎵 Musik: lyssna
    🎤 Sjunga
    🥁 Spela trumma: instrument
    💃 Dansa
    🤸 Gympa: rörelse
    🧘 Yoga: lugn
    ⚽ Fotboll: boll
    🏀 Basket
    🛴 Sparkcykel
    🛹 Skateboard
    🪁 Flyga drake
    🫧 Såpbubblor
    🪣 Sandlådan: hink, spade
    ⛄ Bygga snögubbe: snö
    🛷 Åka pulka: kälke
    ⛸️ Åka skridskor
    🎮 Spela tv-spel: spel, dataspel, datorspel
    📱 Surfplatta: ipad, mobil
    📺 Titta på tv: film
    💻 Dator
    🎮+✋ Sluta spela: stäng av, tv-spel, dataspel, datorspel, skärmtid
    📺+✋ Stäng av tv:n: sluta titta, skärmtid
    📱+✋ Lägg bort surfplattan: sluta, ipad, mobil, skärmtid
    💻+✋ Stäng av datorn: sluta, skärmtid
    🧸+✋ Sluta leka: städa undan`],
  ["🏫", "Förskola & skola", `
    🏫 Förskolan: dagis, skolan
    🧑‍🏫 Fröken: pedagog, lärare
    👫 Kompisar: vänner
    ⭕ Samling
    🍎 Fruktstund
    🛌 Vila: sova
    🎨 Skapande
    🌳 Utevistelse: gå ut, gården
    ✏️ Skriva
    🔢 Räkna: matte
    👂 Lyssna
    👀 Titta
    🙋 Räcka upp handen
    🤫 Vara tyst: tyst
    🧍 Stå i kö: kö
    🪑 Sitta still: sitta
    👋 Hej då: vinka
    👋 Hej: hälsa
    🎒 Hämta väskan
    🚸 Lämning: hämtning`],
  ["😊", "Känslor & kommunikation", `
    😊 Glad
    😢 Ledsen
    😠 Arg
    😨 Rädd
    😴 Trött
    🤒 Sjuk
    🤕 Ont: aj
    🥵 Varm
    🥶 Kall: fryser
    🤤 Hungrig
    😌 Lugn: andas
    🤗 Kram
    👍 Ja
    👎 Nej
    🆘 Hjälp
    ✋ Stopp
    🛑 Sluta
    ⏳ Vänta
    🔁 Igen
    ➕ Mer
    ✅ Klar: färdig
    ⏸️ Paus
    🗣️ Prata
    ❓ Fråga
    💤 Vila`],
  ["🌙", "Dagen & tid", `
    ⏰ Vakna: morgon
    ☀️ Morgon: dag
    🌙 Kväll
    🌃 Natt
    🛏️ Sova: säng
    📖 Saga: godnattsaga
    🧸 Gosedjur: nalle
    🎒 Packa väskan
    📅 Idag
    ⏰ Klockan: tid
    🎂 Kalas: födelsedag
    🎄 Jul
    🎁 Present
    ☀️ Sol: soligt
    🌧️ Regn: regnar
    ❄️ Snö
    💨 Blåsigt: blåser
    ⛈️ Åska
    🌈 Regnbåge`],
  ["👨‍👩‍👧", "Personer", `
    🧒 Jag
    👩 Mamma
    👨 Pappa
    👵 Mormor: farmor
    👴 Morfar: farfar
    👶 Bebis
    👧 Syster: syskon
    👦 Bror: syskon
    👫 Kompis
    🧑‍⚕️ Doktorn: läkare
    👮 Polis
    🧑‍🚒 Brandman`],
  ["🐶", "Djur", `
    🐶 Hund
    🐱 Katt
    🐴 Häst
    🐰 Kanin
    🐦 Fågel
    🦆 Anka
    🐮 Ko
    🐷 Gris
    🐑 Får
    🐟 Fisk
    🐛 Larv: insekt`],
  ["🏥", "Vård", `
    🏥 Sjukhuset
    🧑‍⚕️ Doktorn: läkare
    🦷 Tandläkaren
    💉 Spruta: vaccin
    🌡️ Ta tempen: feber
    💊 Medicin
    🩹 Plåster
    💇 Frisören: klippa håret`],
];

function parsePic(line) {
  const s = line.trim();
  const sp = s.indexOf(" ");
  const [e, b] = s.slice(0, sp).split("+");
  const [t, words = ""] = s.slice(sp + 1).split(": ");
  const p = { e, t: t.trim() };
  if (b) p.b = b;
  if (words.trim()) p.k = words.trim();
  return p;
}

const LIBRARY = TOPICS.map(([e, t, items]) => ({
  e, t, items: items.trim().split("\n").map(parsePic),
}));

// Starter categories and picture schedules. Fixed ids so every device gets the same ones.
const STARTER = {
  cats: [
    ["hem", "🚪", "Gå hemifrån", "#2a9d8f"],
    ["toa", "🚽", "Toarutiner", "#3a86ff"],
    ["mat", "🍽️", "Måltider", "#f4a261"],
    ["stada", "🧹", "Städa", "#8ac926"],
    ["utflykt", "🌳", "Utflykter", "#06a77d"],
    ["morgon", "☀️", "Morgon", "#ff8fab"],
    ["kvall", "🌙", "Gå och lägga sig", "#7b6cf6"],
    ["skarm", "🎮", "Skärmtid", "#e76f51"],
  ],
  boards: [
    ["hem", "Klä på – sommar", "one", "👕 T-shirt|🩳 Shorts|👟 Skor|👒 Solhatt|🧴+☀️ Solkräm|🚪 Gå ut"],
    ["hem", "Klä på – höst", "one", "🚽 Gå på toa|🧦 Strumpor|👖 Byxor|👕 Tröja|🧥+🌧️ Regnjacka|👢 Stövlar|🧢 Mössa|🚪 Gå ut"],
    ["hem", "Klä på – vinter", "one", "🚽 Gå på toa|🧦 Strumpor|👖 Byxor|👕 Tröja|👖+❄️ Täckbyxor|🧥+❄️ Vinterjacka|🥾 Kängor|🧣 Halsduk|🧢 Mössa|🧤 Vantar|🚪 Gå ut"],
    ["toa", "Gå på toa", "one", "👖+⬇️ Dra ner byxorna|🚽+🧒 Sätt dig på toan|🚽+💦 Kissa|🧻 Torka dig|🚽+🌊 Spola|👖+⬆️ Dra upp byxorna|🧼 Tvätta händerna|🤲+🧻 Torka händerna"],
    ["toa", "Tvätta händerna", "one", "💪 Dra upp ärmarna|🚰 Blöt händerna|🧼 Tvål|🫧 Gnugga händerna|💦 Skölj händerna|🤲+🧻 Torka händerna"],
    ["mat", "Äta lunch", "one", "🧼 Tvätta händerna|🪑 Sitt vid bordet|🍽️+👐 Ta mat|🍽️ Äta|🥤 Dricka|🙏 Tack för maten|🍽️+🧽 Duka av"],
    ["mat", "Duka bordet", "list", "🥣 Tallrik|🥛 Glas|🍴 Gaffel|🥄 Sked|🧻 Servett"],
    ["stada", "Städa rummet", "list", "🧸+📦 Plocka undan leksakerna|📚 Böckerna i hyllan|👕+🧺 Kläderna i tvättkorgen|🛏️ Bädda sängen|🗑️ Slänga skräp|✅ Klar"],
    ["utflykt", "Till lekparken", "one", "🎒 Packa ryggsäcken|🧴+💧 Vattenflaska|👟 Skor|🚶 Gå|🛝 Lekparken|🍎 Mellanmål|🏠 Gå hem"],
    ["morgon", "Morgonrutin", "one", "⏰ Vakna|🚽 Gå på toa|👕 Klä på dig|🥣 Frukost|🪥 Borsta tänderna|🪮 Kamma håret|🏫 Förskolan"],
    ["kvall", "Läggdags", "one", "🚽 Gå på toa|🪥 Borsta tänderna|👕+🌙 Pyjamas|🚰 Vatten|📖 Saga|🧸 Gosedjur|💡 Släcka lampan|🛏️ Sova"],
    ["skarm", "Sluta spela, sedan bada", "ft", "🎮+✋ Sluta spela|🛁 Bada"],
    ["skarm", "Sluta titta på tv, sedan äta", "ft", "📺+✋ Stäng av tv:n|🍽️ Äta"],
  ],
};
