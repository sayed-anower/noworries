const app = new LanguageCompiler(); // Will use native browser fetch under the hood

const appConfig = {
  pages: {
    "/": "page.m"
  }
};

// Since fetching files over HTTP is async, handle it via async/await or .then()
app.run(appConfig).then(buildOutput => {
  console.log("Compilation complete!");
  console.log(buildOutput.pages["/"].html);
  
  // Example deployment setting:
  // app.build.pages["/"].html = buildOutput.pages["/"].html;
});