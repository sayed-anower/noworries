async function readFile(filename) {}
function purifyCSS(html, css) {}
// dev can edit header by editing this obj.
let header = {
  logo: 'logo.jpg',
  cls: 'm-0 p-0',
  id: 'myHeader',
}

let myPage = {
  header, nav, content, footer
}
const app = {
  currentPage: '',
  pages: {
    "/route": myPage
  },
}

app.run = ()=>{
  
}
app.select = (page, template)=>{
  
}

app.preview = (page)=>{
  
}

app.show = (temoplate)=>{
  
}

// To select a temoplate for "/" page.
app.select("/", "template-1")

// To preview the page in html.
app.preview("/")

// To get the zip file with final build. Use jsZip.
app.run()

// To show requirements of this module.
app.show("template-1") // user does not know what template-1 require. Does it have a head or nav. so, this function will show requirements clearly of a certain  template in html. when user run it, show requirements im html page instead of rendering pages.

// there will be many templates. but instead of puting it as string, devs can put it in comp_name.xt file, you'll read multiple files & render
const templates = {
  "template-1": {  
    html: `<header class="${cls}">${header}</header>`
  }
}
I actually want to create a system, there dev have very large amount of templates. dev can choose & customize how they want. But this system should make easy for devs & users. any dev can add new template very simply with html function syntax. That will make devs experience better. And, at the end, dev can export project as zip. it is a fully web based framework. no node js. And, it exports index.html, style.css, script.js & config.js
config.js helps to edit something even after build.
and user can use custom css or cls to add css. and at the end we will take all html + css and remove unused css with high accurancy, don't remove vars or others. The framework & after build code both should be extremely high performance based.