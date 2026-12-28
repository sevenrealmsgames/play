/* FA27 Ultimate Football: the names players can have. Every list is "first names | family names" for one country, all made up by mixing.
   No famous footballer's family name may go in here: tests/data.test.mjs holds the list it is checked against
   (it lives in the test so that no real footballer's name is in the game itself). */
(function (root) { 'use strict'; const FA = root.FA = root.FA || {};
  const L = {
    ENG: 'Callum Nathan Toby Alfie Reece Joel Elliot Dominic Theo Lewis Isaac Tyrell Kieran Ashton Corey Owen Jermaine Miles Finley Zachary|Hartwell Pemberton Ashdown Marlowe Thackeray Winslade Brackley Fenwick Holloway Kettering Addington Loxley Whitlock Garside Penrose Ridgeway Halstead Merriman Templeton Wycliffe Bexley Carrow Dunmore Eastcott Farrant Adeyinka Lindo Osgathorpe Quarrington Selwood Thornbury Underhay',
    SCO: 'Fraser Struan Hamish Lachlan Rory Angus Calum Euan Innes Murray|Kinloch Drummond Abercrombie Strathearn Galbraith Lockhart Dunbeath Carmichael Ogilvie Torrance',
    IRL: 'Cillian Oisin Fionn Darragh Cormac Eoin Tadhg Ronan Declan Senan|Kilbride Tiernan Mulcahy Rafferty Hanrahan Loughrey Geraghty Cassidy Devaney Scanlon',
    FRA: 'Mathis Bastien Jules Rayan Loris Enzo Corentin Malo Ismael Yanis Tristan Gael Amadou Noah Quentin Florian|Beaumont Lacroisette Delorme Vasseur Marchandeau Rivoire Chardonnet Montbel Fontanel Berthier Duvernay Castellane Sauvageot Kerouan Tessier Bourdelle Aubertin Charrier Diakhite Maurandy Pellerin Roussillon Coudray Lamarque',
    ESP: 'Marco Iker Adrian Hugo Unai Nicolas Ruben Gael Izan Bruno Mateo Asier Oriol Dario Saul Jon|Vidalba Arrizaga Montoliu Castellanos Beltranes Olmeda Quirante Salvatella Zubieta Carrasquer Benavente Escribano Llorach Manzaneda Pedrosillo Rocafort Santacana Tordera Urbieta Villalonga Aldama Barrachina Cienfuegos Fontova',
    POR: 'Tomas Duarte Afonso Rodrigo Martim Simao Diogo Lourenco Goncalo Vasco Rafael Henrique|Alcobaca Barradas Cardigos Esperanca Ferragudo Gouveia Lagarto Mourisca Nogueira Quintanilha Severim Tavora Valadares Zagalo Bragas Carvalheira Espinho',
    ITA: 'Lorenzo Matteo Edoardo Riccardo Tommaso Gabriele Samuele Davide Filippo Pietro Elia Giacomo Nicolo Leonardo|Belcastro Caravelli Montefosco Sartorelli Valmarin Ferrantino Grimaudo Lucarno Morandini Petrucciani Rosmini Santorelli Tagliabue Vercellone Zanobini Brancaleo Castiglia Donadeo Fiorentin Malaspina',
    GER: 'Jannik Lukas Moritz Felix Niklas Emil Jonas Tim Finn Leon Kilian Malte Henning Can Maximilian|Achterberg Brandhorst Drexelius Eichenauer Falkenrath Grunewald Hasselbach Kirchhain Lindenau Mohrbach Oberwald Rautenberg Steinkamp Tannhauser Uhlendorf Voigtland Wiesenthal Zellerfeld Bachschmid Hohmeier Kesselbach',
    NED: 'Daan Sem Bram Thijs Jelle Ruben Lars Milan Niek Sven Jayden Stijn Gijs|Aldenkamp Brinkhuis Dijkgraaf Haverkort Kruisland Leeuwerik Mollema Oosterbaan Schipperijn Terpstra Uitenbroek Vlaanderen Wijnstra Zandstra Hoogland Boonstra',
    BEL: 'Arthur Senne Wout Lowie Robbe Maxime Jarne Elias Noe Lander|Vermandere Claeysens Dewitte Goossenaerts Lambrecht Moerman Peetermans Steenhoudt Vanhove Wauteraers Delvaux Bulcaen',
    AUT: 'Fabian Matthias Dominik Raphael Valentin Julian Tobias Marcel|Achleitner Brandstetter Edlinger Gruberbauer Hinterhofer Kaltenbach Mayrhuber Pichlmaier Steinacher Wolfsgruber',
    SUI: 'Nico Silvan Loic Dario Yannick Remo Fabio Kevin|Aebischmid Bruggisser Caflisch Hunziker Kaufmann Oberli Ramseyer Sprunger Wyssmann Zurbriggen',
    DEN: 'Mikkel Rasmus Emil Oliver Magnus Frederik Jeppe Tobias Kasper Villads|Aagesen Bjerregaard Damsbo Falkenberg Hedegaard Kjeldsen Lyngbye Overby Rosenvang Skovgaard Thrane Vestergren',
    SWE: 'Axel Viktor Elias Ludvig Oskar Albin Hampus Melker Filip Sixten Isak|Almqvist Bergstrand Cederlund Dahlgren Engstrand Forslund Hagberg Lilliehook Nordenfelt Rosenlund Sjoholm Tornkvist Wahlstrom Ostlund Ekdahlen',
    NOR: 'Sander Henrik Jonas Eirik Mathias Sondre Tobias Kristoffer Oskar Vetle Marius|Aasgaard Bakkerud Dalseth Eidsvaag Fosseide Grindheim Haugland Kvamme Lyngstad Myklebust Nesheim Rognerud Solheimsnes Tveitan Ulvund Vikanes',
    FIN: 'Eetu Joonas Onni Aleksi Niilo Rasmus Topias Elias Lauri Veeti|Aaltonen Hakkarainen Jokisalo Karvinen Laaksonen Makiranta Niskala Peltola Rautiola Salovaara Tuomela Vainikainen Koskela',
    POL: 'Kacper Szymon Bartosz Mikolaj Jakub Dawid Filip Oskar Igor Wiktor Patryk|Borowiak Czarnota Dabrowicz Gorzelak Jastrzab Kowalczuk Lisiecki Malinowicz Nadolny Ostrowicz Pawlikowski Rogalski Sobieraj Wierzba Zawistow',
    CZE: 'Vojtech Ondrej Matej Radim Dominik Stepan Tomas Adam|Benisek Cermakov Dvoracek Havranek Jelinkov Kratochvil Machalek Novotnik Prochazkov Vesely',
    CRO: 'Luka Ante Josip Domagoj Marin Karlo Bruno Petar Duje Fran|Babicevic Cvitanov Drazic Grgurevic Jurisic Kolarevic Matosevic Pavlinovic Radmanovac Stankovac Tomasevich Vukorepa',
    SRB: 'Nemanja Lazar Stefan Uros Vuk Filip Milos Aleksa|Arsenovic Bogdanov Djurickov Gavrilov Jankovac Lukovic Miletic Obradov Savkovic Trifunov Zivanov',
    GRE: 'Stavros Nikos Giannis Dimitris Kostas Alexis Petros Thanos Vasilis Christos Andreas|Anagnostou Dimakis Economou Galanakis Kalogeras Lambrou Markantonis Papavasiliou Rallis Stathakis Theodorakis Vlahakis Xenakis Zografos Kontos Melas',
    TUR: 'Emre Kerem Baris Ozan Deniz Mert Yusuf Berkay Kaan Tolga|Akyildiz Bozkurt Cetinkaya Demirkol Ergun Gunesli Karabacak Ozdemirci Sahinoglu Tekinalp Yalcinkaya',
    UKR: 'Artem Danylo Bohdan Maksym Taras Ostap Nazar Yevhen|Bondarchuk Chornovil Danylenko Hnatyuk Kovalchuk Lysenko Marchuk Petrenko Savchuk Tkachuk Vasylenko',
    BRA: 'Caio Thiago Vitor Igor Luan Renan Matheus Wesley Breno Kaua Danilo Murilo Otavio Yago|Albuquerque Bittencourt Camargo Drumond Fagundes Guaranys Lacerda Macedo Novaes Paranhos Queiroz Rezende Siqueira Taveira Uchoa Vasconcelos Xavante Zanetta Brandolim Cerqueira Teixeirinha Mourao',
    ARG: 'Tomas Facundo Agustin Leandro Joaquin Valentin Ezequiel Franco Ramiro Nahuel Ignacio|Altamirano Bustamante Casares Echenique Figueredo Gorostiza Irigoyen Lezama Monteagudo Olivares Pellicer Quiroga Santillan Urdaneta Villafane Zamudio',
    URU: 'Santiago Bruno Federico Matias Gonzalo Emiliano Nicolas Rodrigo|Arostegui Berrutti Curbelo Etchegaray Ferraro Lavalleja Mendizabal Pintos Silveira Techera',
    COL: 'Juan-Camilo Andres Sebastian Yeison Mateo Daniel Cristian Duvan|Agudelo Buitrago Cadavid Echavarria Giraldo Londono Marulanda Pardavila Rengifo Tamayo Zuluaga',
    MEX: 'Emilio Diego Rodrigo Santiago Alan Ulises Uriel Gerardo|Altamira Bahena Cisneros Escobedo Garibay Huizar Landeros Montesinos Quintanar Villasenor',
    USA: 'Tyler Mason Caleb Brandon Dante Austin Jaylen Cole|Beckwith Calloway Ellsworth Hargrove Langford Prescott Stratton Vandermeer Whitfield Yarborough',
    NGA: 'Emeka Tunde Chidi Kelechi Ifeanyi Segun Obinna Femi Uche Ayo|Abiodun Balogunde Chukwuma Ezenwa Igwebuike Nwachukwu Ogundele Oyelaran Uzochi Adebisi Olatunji',
    SEN: 'Mamadou Cheikh Ousmane Moussa Abdou Pape Lamine Ibou|Badiane Camarasse Diaw Ngom Gassama Ndiongue Samb Thiam Wade Tounkara Senghore',
    GHA: 'Kwame Kofi Yaw Kojo Emmanuel Nana Kwabena Ebo|Agyepong Bediako Darkwa Frimpah Gyekye Nkansah Oforiwaa Tandoh Yankson Asamani',
    CIV: 'Serge Didace Abdoul Kader Souleymane Arnaud Yao Ibrahim|Achille Boguifo Coffie Dagnogo Gbane Kouadio Loukou Tiemele Seka Tanoh',
    CMR: 'Christian Andre Joel Olivier Franck Georges Martin Boris|Abanda Bikoro Ekwalla Fokou Kamdem Mbarga Ndongo Nkoulom Tchamba Wandji',
    MAR: 'Ayoub Anass Bilal Zakaria Ilias Reda Soufiane Hamza Nabil|Alaouine Benkirane Chraibi Essaidi Fassi Guennoun Iraqi Lahlou Oulhaj Tazi Zniber',
    EGY: 'Karim Omar Tarek Youssef Amr Hossam Seif Ziad|Abdelwahab Badrawi Eldessouki Ghoneim Helmy Mahfouz Naguib Shalaby Wahdan Zaghloul',
    JPN: 'Haruto Ren Sota Kaito Riku Daiki Yuma Takeru Shun Hayato Kenta|Amagawa Fujimori Hanazawa Isobe Kawabata Matsukaze Nishimori Onodera Sakurai Takahata Uemori Yoshimoto Kurosawa',
    KOR: 'Do-yun Ji-hoon Min-jae Seo-jun Tae-hyun Hyun-woo Jun-seo Woo-jin Si-woo|Baek Byeon Eom Geum Maeng Noh Pyo Seok Tak Yeon',
    AUS: 'Lachlan Jarrod Cooper Riley Tyson Bailey Harrison Flynn|Ballantyne Coolidge Darlington Everingham Hollis Kirkwood Mackellar Rushworth Stanthorpe Winterbourne',
    KHM: 'Vibol|Hor'
  };
  // Turned into { ENG:{ first:[..], last:[..] } }
  FA.names = Object.fromEntries(Object.entries(L).map(([k, v]) => { const [a, b] = v.split('|'); return [k, { first: a.split(' '), last: b.split(' ') }]; }));
})(typeof window !== 'undefined' ? window : globalThis);
