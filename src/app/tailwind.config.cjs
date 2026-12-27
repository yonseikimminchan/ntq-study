const path = require('path');
module.exports = {
  content: ['App.jsx', 'web.js', 'store-web.js', 'store-artifact.js', 'page.html'].map(f => path.join(__dirname, f)),
  theme: {
    screens: {sm:'560px', md:'760px', lg:'1024px', xl:'1280px'},
    extend: {
      colors: {bg:'var(--bg)', paper:'var(--paper)', sub:'var(--sub)', ink:'var(--ink)', mut:'var(--mut)', line:'var(--line)', navy:'var(--navy)', navy2:'var(--navy2)', gold:'var(--gold)', goldink:'var(--goldink)', goldsoft:'var(--goldsoft)', ok:'var(--ok)', oksoft:'var(--oksoft)', warn:'var(--warn)', warnsoft:'var(--warnsoft)', ng:'var(--ng)', ngsoft:'var(--ngsoft)', act:'var(--act)', onact:'var(--onact)', k1:'var(--k1)', k2:'var(--k2)', k3:'var(--k3)'},
      fontFamily: {sans:['"IBM Plex Sans KR"', '"Apple SD Gothic Neo"', '"Malgun Gothic"', 'sans-serif']},
      borderRadius: {DEFAULT:'8px', lg:'12px'}
    }
  }
};
