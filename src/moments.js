// Nachgestellte Torszenen in Rams Park.
// Koordinaten in Metern: x quer zum Feld (-34 … 34), z längs (Tor bei z = +52,5), y Höhe.
// Ball: [Zeit s, x, y, z]. Spieler: [Zeit s, x, z, Neigung rad, Höhe m] (Neigung/Höhe für Torwart und Sprünge).
// Bewegungen sind nach Spielberichten und Videos angenähert, nicht vermessen. Spielrichtung und Seiten sind geschätzt.
const W=(x,z,jump)=>[[0,x,z,0,0],[1.7,x,z,0,jump?.5:0],[2.05,x,z,0,0],[9,x,z,0,0]];
export const MOMENTS=[
{id:'tete-cph',scorer:'Tetê',opp:'FC Kopenhagen',date:'20.09.2023',comp:'Champions League, Gruppe A',minute:88,score:'2:2',
 board:['GS 1 – 2 FCK','GS 2 – 2 FCK'],note:'Flanke Wilfried Zaha, Schuss mit links aus der Strafraummitte ins rechte Eck. Von den Fans zum Tor der CL-Saison 2023/24 gewählt.',
 src:['https://www.uefa.com/uefachampionsleague/news/028e-1b153d058a9e-ae777587385d-1000--tete-tops-fan-vote-for-best-goal-of-the-2023-24-uefa-champi'],
 dur:6.5,goalT:2.9,focus:[0,44],
 ball:[[0,26,.11,40],[.8,27,.11,43],[1,26.5,.3,43.5],[1.6,12,3.2,43],[2.15,1.5,.8,42],[2.3,1,.4,41.8],[2.9,-3,.4,52.6],[3.2,-3.2,.3,54],[6.5,-3.2,.11,54.2]],
 actors:[
  {n:'Tetê',team:'gs',scorer:1,k:[[0,4,36],[1.6,2,40],[2.25,1.2,41.6],[3,-.5,43],[6.5,-12,44]]},
  {n:'Zaha',team:'gs',k:[[0,25,38],[.85,26.8,42.5],[1.6,25,44],[6.5,18,46]]},
  {team:'gs',k:[[0,-8,38],[6.5,-6,42]]},{team:'gs',k:[[0,10,34],[6.5,9,38]]},
  {team:'opp',k:[[0,3,43],[2.2,2,44.5],[6.5,1,45]]},{team:'opp',k:[[0,-4,45],[6.5,-3,46]]},{team:'opp',k:[[0,10,46],[6.5,7,47]]},{team:'opp',k:[[0,-10,42],[6.5,-8,44]]},
  {n:'Grabara',team:'gk',k:[[0,1.2,51.8,0,0],[2.4,0,51.8,0,0],[2.85,-2.4,51.8,-1.3,.35],[6.5,-2.8,51.8,-1.5,.2]]}]},
{id:'icardi-fcb',scorer:'Mauro Icardi',opp:'FC Bayern München',date:'24.10.2023',comp:'Champions League, Gruppe A',minute:30,score:'1:1',
 board:['GS 0 – 1 FCB','GS 1 – 1 FCB'],note:'Panenka-Elfmeter gegen Sven Ulreich, danach Icardis Jubel mit den Händen hinter den Ohren. Das Spiel endete 1:3.',
 src:['https://www.flashscore.com/news/soccer-champions-league-bayern-keep-up-perfect-start-to-champions-league-in-turkey-inter-down-salzburg/C0fMxgj4/'],
 dur:7,goalT:3.6,focus:[0,44],
 ball:[[0,0,.11,41.5],[2.2,0,.11,41.5],[2.6,0,1.6,45.5],[3.1,0,1.9,49.5],[3.6,0,1.3,52.6],[3.9,0,.6,54],[7,0,.11,54.2]],
 actors:[
  {n:'Icardi',num:9,team:'gs',scorer:1,k:[[0,-1.8,37.5],[1,-1.8,37.5],[2.15,-.5,40.9],[2.6,0,42.2],[4.5,-8,40],[7,-14,36]]},
  {team:'gs',k:[[0,-10,35],[7,-9,38]]},{team:'gs',k:[[0,8,35],[7,6,39]]},{team:'gs',k:[[0,0,33],[7,-3,37]]},
  {team:'opp',k:[[0,-6,35],[7,-5,37]]},{team:'opp',k:[[0,5,34.5],[7,4,36]]},{team:'opp',k:[[0,12,35],[7,10,37]]},
  {n:'Ulreich',team:'gk',k:[[0,0,52.4,0,0],[2.2,0,52.4,0,0],[2.6,-2.2,52.3,-1.2,.4],[3,-2.8,52.3,-1.5,.2],[7,-2.8,52.3,-1.5,.2]]}]},
{id:'ziyech-mun',scorer:'Hakim Ziyech',opp:'Manchester United',date:'29.11.2023',comp:'Champions League, Gruppe A',minute:29,score:'1:2',
 board:['GS 0 – 2 MUN','GS 1 – 2 MUN'],note:'Freistoß aus rund 25 Metern halbrechts, an der Mauer vorbei ins Tor. Ziyech traf an diesem Abend zweimal per Freistoß, Endstand 3:3.',
 src:['https://www.tntsports.co.uk/football/champions-league/2023-2024/galatasaray-v-manchester-united-uefa-champions-league-live_sto9898245/story.shtml'],
 dur:7,goalT:2.95,focus:[-3,38],
 ball:[[0,-7,.11,27.5],[1.6,-7,.11,27.5],[1.95,-5.2,2.6,33],[2.35,-1.5,3,41],[2.65,1.2,2.4,47],[2.95,2.6,1.6,52.6],[3.2,2.8,1,54],[7,2.8,.11,54.2]],
 actors:[
  {n:'Ziyech',num:22,team:'gs',scorer:1,k:[[0,-10,24.5],[1,-10,24.5],[1.6,-7.6,27],[2.4,-6,29],[4,-12,31],[7,-20,30]]},
  {team:'gs',k:[[0,0,36],[7,1,42]]},{team:'gs',k:[[0,2.5,36.2],[7,3,43]]},{team:'gs',k:[[0,-12,38],[7,-9,42]]},
  {team:'opp',k:W(-4.2,36.6,1)},{team:'opp',k:W(-3.5,36.6,1)},{team:'opp',k:W(-2.8,36.6,1)},{team:'opp',k:W(-2.1,36.6,1)},{team:'opp',k:[[0,6,40],[7,5,42]]},
  {n:'Onana',team:'gk',k:[[0,-.8,51.8,0,0],[2.6,0,51.8,0,0],[2.9,1.4,51.8,.6,.2],[7,1.4,51.8,.6,0]]}]},
{id:'drogba-rma',scorer:'Didier Drogba',opp:'Real Madrid',date:'09.04.2013',comp:'Champions League, Viertelfinale',minute:72,score:'3:1',
 board:['GS 2 – 1 RMA','GS 3 – 1 RMA'],note:'Flanke von rechts, Drogba dreht sich und lupft den Ball mit der Hacke ins lange Eck. Das Spiel endete 3:2, Real kam trotzdem weiter.',
 src:['https://www.eurosport.com/football/champions-league/2012-2013/live-galatasaray-real-madrid_mtc519129/live-commentary.shtml'],
 dur:6,goalT:2.95,focus:[2,46],
 ball:[[0,30,.11,40],[.9,30,.11,44],[1.2,29,.3,45],[1.75,16,3.5,46.5],[2.3,1.6,.9,46.8],[2.4,1.3,.4,47],[2.95,-3.2,.35,52.6],[3.3,-3.4,.3,54.2],[6,-3.4,.11,54.3]],
 actors:[
  {n:'Drogba',num:12,team:'gs',scorer:1,k:[[0,4,40],[1.2,2.5,44.5],[2.3,1.6,46.4],[2.6,1.2,46.3],[3.4,6,44],[6,18,40]]},
  {team:'gs',k:[[0,29,38],[.9,30,43.6],[1.4,28.5,45],[3,26,44],[6,22,42]]},{team:'gs',k:[[0,-6,34],[6,-4,40]]},
  {n:'Varane',team:'opp',k:[[0,3,42],[2.3,1.8,47.2],[3,1.5,47.5],[6,3,46]]},{team:'opp',k:[[0,-5,44],[2.4,-3,46.5],[6,-3,46]]},{team:'opp',k:[[0,12,43],[2,8,45],[6,8,44]]},
  {n:'Diego López',team:'gk',k:[[0,1.5,51.8,0,0],[2.3,.5,51.7,0,0],[2.7,-1.8,51.6,-1.1,.4],[3.2,-2.4,51.6,-1.5,.2],[6,-2.4,51.6,-1.5,.2]]}]},
{id:'sneijder-fb',scorer:'Wesley Sneijder',opp:'Fenerbahçe',date:'Saison 2013/14',comp:'Süper Lig, Derby',minute:null,score:null,
 board:['GS – FB','GOL SNEIJDER'],note:'Sneijder zieht von links nach innen und schießt von der Strafraumgrenze flach ins lange Eck. Nachgestellt nach seinem Tor-Video; Spielstand und Minute nicht überprüft.',
 src:[],
 dur:6,goalT:2.4,focus:[-8,42],
 ball:[[0,-16,.11,32],[1.4,-11,.11,36.2],[1.55,-10.6,.25,36.6],[2.35,3.1,.35,52.55],[2.6,3.3,.3,54],[6,3.3,.11,54.1]],
 actors:[
  {n:'Sneijder',num:10,team:'gs',scorer:1,k:[[0,-17,31],[1.45,-11.3,35.8],[2,-10,37],[6,-24,44]]},
  {team:'gs',k:[[0,6,40],[6,5,44]]},{team:'gs',k:[[0,-2,30],[6,-6,38]]},
  {team:'opp',k:[[0,-9,40],[1.5,-9.5,38.5],[6,-10,40]]},{team:'opp',k:[[0,0,44],[6,1,46]]},{team:'opp',k:[[0,6,45],[6,6,46]]},
  {team:'gk',k:[[0,-1,51.5,0,0],[1.7,0,51.6,0,0],[2.2,2.6,51.7,1.3,.35],[6,2.8,51.7,1.5,.2]]}]}
];
