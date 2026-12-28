/* UA27: the names players can have. Each list is "first names | family names", mixed by data.js.
   MAO = Māori and NZP = Pākehā names for New Zealanders; the others are one country each.
   HEROES are a playful nod to the stars of 1990s rugby, each with a letter or so moved. Nobody here is a real person. */
(function (root) { 'use strict'; const UA = root.UA = root.UA || {};
  const L = {
    MAO: 'Tāne Wiremu Hēmi Rāwiri Tama Mikaere Hoani Matiu Nikora Kauri Ariki Ihaia Paora Piripi Rongo Tāmati Hōhepa Anaru Eruera Hāre Maaka Manaaki Tūmanako Kāhu Rewi Wīremu Tai Kahukura Nikau Te-Ao|Tāwhiri Mataira Rangihuna Takerei Tamihana Wharepapa Kīngi Pōtae Rāpana Heremaia Ruawai Karaitiana Horomona Tautahi Haereroa Tīpene Wharerau Manihera Paraone Rāwhiti Kereama Hēnare Ngātai Paewhenua Tūroa Waikare Pūriri Matangi Hakaraia Tūmoana Whaanga Rangiwai Kaihau Tāwhai Moanaroa Pāteriki Rēweti Hūria Maunganui Ngārimu',
    NZP: 'Cody Braden Hamish Logan Regan Blair Flynn Brodie Shaun Mitchell|Hartley Mackersey Dunstan Thornbury Renwick Calder Whitcombe Ballantyne Garrick Sutherby',
    SAM: 'Ioane Tavita Malakai Lafaele Afa Iosefa Petelo Filipo Tasi Manu Sefo Faleolo Sio Tama Alesana Mikaele|Leavasa Faumuina Alofipo Lemalu Seumalo Tofilau Fonoti Matagi Tauiliili Faleafa Amituanai Lealaiauloto Ulufale Pouono Sialafua Taulealea Malietau Tuiasau Leiataua Vaovasa',
    TGA: 'Sione Viliami Tevita Semisi Paula Siaosi Mosese Latu Isileli Pita Maka Feleti Kava Sosaia|Lolohea Kaufusi Vaipulu Langi Manukia Tupouto Halafihi Paongo Veikune Kolomatangi Fonuamana Moalapau Hopoate-Lea Latailangi Taukolo Vunipoa Folau-Mahe Kioa',
    FIJ: 'Ratu Waisake Semi Josua Apisai Seremaia Ilaitia Jone Epeli Vereniki Sakiusa Isikeli Eroni Tomasi|Raivalu Delaibatiki Koroivuki Waqanivalu Vunisei Bolatagane Naivaluwaqa Cavubati Saukuru Vuetibau Kunatuba Ravutia Tikoinasau Nabouwalu Qalowasa Koroitamana',
    COK: 'Tere Teariki Ngatokorua Tuakana Mata Nooroa Ngatama Tupu|Tereora Maoate Teokotai Rongokea Vaevae Kamana Tuaineiti Ngametua Arerangi',
    TAH: 'Teva Manua Tamatoa Heimanu Raimana Teiki Moana Ariitea|Teriitahi Maitere Tehei Faatau Tetuanui Tauraa Punuarii Teihotaata Mahuru',
    HAW: 'Keoni Kaleo Kimo Kekoa Makoa Ikaika Nalu Kainoa|Kealoha Kahananui Makua Nakoa Kekona Palakiko Mahoe Keawe Kaleohano',
    AUS: 'Lachlan Jarrod Bryce Darcy Angus Mitch Zac Reece|Hollister Merrick Dunleavy Tarrant Wakeham Coburn Ashgrove Pickering Lorrimer',
    ENG: 'Callum Toby Alfie Elliot Dominic Lewis Miles Owen|Hartwell Pemberton Marlowe Winslade Fenwick Holloway Loxley Garside Penrose Halstead',
    SCO: 'Fraser Struan Rory Calum Euan Innes Murray Ruaridh|Kinloch Drummond Abercrombie Strathearn Galbraith Dunbeath Ogilvie Torrance Glenorchy',
    IRL: 'Cillian Oisin Fionn Darragh Cormac Eoin Tadhg Ronan|Kilbride Tiernan Mulcahy Rafferty Hanrahan Geraghty Cassidy Devaney Scanlon',
    WAL: 'Gethin Rhodri Iolo Steffan Emrys Macsen Dylan|Penhallow Llewelyn Cadwgan Maddocks Trefor Gwynne Prydderch',
    FRA: 'Mathis Bastien Jules Loris Corentin Malo Tristan Florian|Beaumont Delorme Vasseur Rivoire Montbel Fontanel Berthier Duvernay Castellane Tessier',
    RSA: 'Ruan Pieter Lwazi Sipho Hennie Thabo Jaco Francois|Bredenkamp Mthembane Oosthuysen Dlaminze Vermaakt Nkabini Grobbelaer Swanepoort Zwelini',
    ARG: 'Santiago Facundo Tomas Joaquin Ramiro Ignacio Mateo|Etchegaray Villalonga Barrachina Olmeda Quirante Zubieta Ferreyra Urbieta',
    JPN: 'Kenta Ryota Shota Daichi Haruto Yuto Takumi|Morikawa Hayasaka Fujimori Okabe Shimazu Tachikawa Nishioka',
  };
  UA.names = Object.fromEntries(Object.entries(L).map(([k, v]) => { const [first, last] = v.split('|').map(x => x.split(' ').map(n => n === 'Te-Ao' ? 'Te Ao' : n)); return [k, { first, last }]; }));

  /* position, country, rating, first name, family name. The first 23 are the Legends side (1 to 15, then the bench); the rest are stars at the clubs */
  UA.heroes = `PR NZL 91 Olo|Browne
HK NZL 93 Shaun|Fitzpatrik
PR SAM 90 Pita|Fatialofo
LK NZL 92 Iain|Jonas
LK AUS 94 Jon|Eeles
FL NZL 94 Mikael|Janes
FL NZL 92 Josh|Kronfold
N8 NZL 94 Zinzen|Brooks
HB RSA 93 Joast|van der Westhuisen
FF NZL 93 Andru|Mehrtans
WG NZL 97 Jona|Lomo
CE NZL 92 Frenk|Bunse
CE NZL 93 Tano|Umango
WG AUS 94 David|Campeso
FB NZL 95 Kristian|Cullin
HK IRL 91 Keeth|Woad
PR ENG 90 Jasen|Leonarp
LK ENG 92 Marten|Johnsen
FL RSA 91 Francois|Pienaor
HB NZL 91 Justen|Marshell
FF NZL 92 Karlos|Spenser
WG NZL 92 Jeff|Wilsen
FB FRA 93 Serge|Blanko
PR RSA 85 Oz|du Rondt
PR NZL 84 Craig|Dowde
HK AUS 84 Phil|Kerns
LK NZL 84 Robyn|Brooka
FL SAM 84 Pat|Lamo
FL ENG 84 Niel|Bock
N8 ENG 85 Laurence|Dallaglia
N8 NZL 85 Buck|Shelfard
HB SCO 84 Garry|Armstrang
FF NZL 85 Grent|Fax
FF RSA 84 Joel|Stranski
FF FIJ 86 Waisale|Serevu
FF ENG 84 Rab|Andrews
CE NZL 85 Walter|Lyttle
CE FRA 86 Philipe|Sello
CE ENG 85 Jeremi|Guscitt
CE AUS 86 Tim|Horen
CE SAM 84 To'o|Vaego
WG NZL 86 Jon|Kirwen
WG SAM 86 Va'aiga|Tuigamalo
WG ENG 85 Rori|Underwoad
WG NZL 84 Erik|Rusch
WG IRL 83 Simun|Geoghegun
FB RSA 86 Andri|Jouberd
FB SCO 85 Gavan|Hestings
FB NZL 84 Glenn|Osbirne`.split('\n').map(l => { const [, pos, nation, ovr, first, last] = l.match(/^(\S+) (\S+) (\S+) ([^|]+)\|(.+)$/); return { pos, nation, ovr: +ovr, name: first + ' ' + last, short: last.toUpperCase() }; });
})(typeof window !== 'undefined' ? window : globalThis);
