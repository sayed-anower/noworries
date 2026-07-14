// 1. Tag Configuration Map (Easy to modify, add, or edit)
const ELEMENT_TAG_MAP = {
  button: "button",
  link: "a",
  container: "div"
};

// 2. Default File Reader (Uses browser fetch)
async function defaultReadFile(path) {
  try {
    const response = await fetch(path);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.text();
  } catch (error) {
    throw new Error(`Failed to read file at "${path}": ${error.message}`);
  }
}


class LanguageCompiler {
  constructor(customReadFile = defaultReadFile, elementMap = ELEMENT_TAG_MAP) {
    // Inject the custom reader function (browser fetch by default)
    this.readFile = customReadFile; 
    this.elementMap = elementMap;
  }

  // --- TOKENIZER ---
  tokenize(code) {
    let cleanCode = code
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*/g, "");

    const tokenRegex = /'[^']*'|"[^"]*"|[a-zA-Z_][a-zA-Z0-9_]*|[:;,={}]/g;
    let match;
    const tokens = [];

    while ((match = tokenRegex.exec(cleanCode)) !== null) {
      tokens.push(match[0]);
    }
    return tokens;
  }

  // --- PARSER ---
  parse(tokens) {
    let index = 0;
    const ast = { imports: [], declarations: [], exports: [] };

    const peek = () => tokens[index];
    const next = () => tokens[index++];

    while (index < tokens.length) {
      let token = peek();

      // Parse Imports
      if (token === "use") {
        next(); 
        const importedNames = [];
        while (peek() && peek() !== "from") {
          let name = next();
          if (name !== ",") importedNames.push(name);
        }
        next(); 
        const paths = [];
        while (peek() && peek() !== ";") {
          let path = next();
          if (path !== ",") {
            paths.push(path.slice(1, -1));
          }
        }
        next(); 
        ast.imports.push({ importedNames, paths });
        continue;
      }

      // Parse Exports
      if (token === "export") {
        next(); 
        const item = this.parseStatement(peek, next);
        if (item) {
          ast.exports.push(item);
          ast.declarations.push(item);
        }
        continue;
      }

      const statement = this.parseStatement(peek, next);
      if (statement) {
        ast.declarations.push(statement);
      }
    }
    return ast;
  }

  parseStatement(peek, next) {
    let identifier = next();
    if (!identifier) return null;

    if (peek() === ";") {
      next(); 
      return { type: "ElementInstantiation", name: identifier, config: {} };
    }

    if (peek() === "=") {
      next(); 
      let valueNode = this.parseExpression(peek, next);
      if (peek() === ";") next(); 
      return { type: "VariableDeclaration", name: identifier, value: valueNode };
    }

    if (peek() === ":") {
      next(); 
      const config = this.parseConfig(peek, next);
      return { type: "ElementInstantiation", name: identifier, config };
    }

    return null;
  }

  parseExpression(peek, next) {
    let token = next();
    
    if (token.startsWith("'") || token.startsWith('"')) {
      return { type: "Literal", value: token.slice(1, -1) };
    }

    if (this.elementMap[token]) {
      if (peek() === ":") {
        next(); 
        return { type: "ElementInstantiation", name: token, config: this.parseConfig(peek, next) };
      }
      return { type: "ElementInstantiation", name: token, config: {} };
    }

    return { type: "Identifier", name: token };
  }

  parseConfig(peek, next) {
    const config = {};
    while (peek() && peek() !== ";" && peek() !== ",") {
      let key = next();
      if (key === ",") continue;
      
      if (peek() === ":") {
        next(); 
        config[key] = this.parseExpression(peek, next);
      }
      
      if (peek() === ",") {
        next(); 
      }
    }
    return config;
  }

  // --- ASYNC RUNTIME COMPILER ---
  async compilePage(fileName, activeScope = { vars: {}, exports: {} }) {
    // Dynamically fetch the file contents from the network or source path
    const code = await this.readFile(fileName);

    const tokens = this.tokenize(code);
    const ast = this.parse(tokens);

    // 1. Resolve Imports Asynchronously
    for (const imp of ast.imports) {
      for (const path of imp.paths) {
        const moduleScope = { vars: {}, exports: {} };
        // Recursive call waiting for network read
        await this.compilePage(path, moduleScope);
        
        Object.keys(moduleScope.exports).forEach((key) => {
          if (imp.importedNames.includes(key)) {
            activeScope.vars[key] = moduleScope.exports[key];
          }
        });
      }
    }

    // 2. Evaluate Declarations
    let finalOutputElements = [];

    const resolveValue = (node) => {
      if (!node) return null;
      if (node.type === "Literal") return node.value;
      if (node.type === "Identifier") {
        if (node.name === "this.txt") return "this.txt";
        if (activeScope.vars[node.name] !== undefined) {
          return activeScope.vars[node.name];
        }
        throw new Error(`Undefined variable reference: "${node.name}"`);
      }
      if (node.type === "ElementInstantiation") {
        return node; 
      }
      return null;
    };

    ast.declarations.forEach((decl) => {
      if (decl.type === "VariableDeclaration") {
        const evaluatedVal = resolveValue(decl.value);
        activeScope.vars[decl.name] = evaluatedVal;
        
        const isExported = ast.exports.some(e => e.name === decl.name);
        if (isExported) {
          activeScope.exports[decl.name] = evaluatedVal;
        }
      } else if (decl.type === "ElementInstantiation") {
        finalOutputElements.push(decl);
      }
    });

    // 3. Generate HTML output
    const renderElement = (elem) => {
      let elemType = elem.name;
      let targetConfig = {};

      if (activeScope.vars[elemType] && activeScope.vars[elemType].type === "ElementInstantiation") {
        const template = activeScope.vars[elemType];
        elemType = template.name;
        targetConfig = { ...template.config, ...elem.config };
      } else {
        targetConfig = elem.config || {};
      }

      const htmlTag = this.elementMap[elemType];
      if (!htmlTag) {
        throw new Error(`Compile Error: Element tag "${elemType}" is invalid.`);
      }

      let idAttr = "";
      let classAttr = "";
      let textContent = "";
      let childContent = "";

      Object.keys(targetConfig).forEach((key) => {
        let val = resolveValue(targetConfig[key]);

        if (key === "id") {
          idAttr = ` id="${val}"`;
        } else if (key === "style" || key === "cls") {
          classAttr = classAttr ? `${classAttr} ${val}` : ` class="${val}"`;
        } else if (key === "txt") {
          textContent = val;
        } else if (key === "child") {
          if (typeof val === "object" && val !== null) {
            childContent = renderElement(val);
          } else if (typeof val === "string") {
            if (activeScope.vars[val]) {
              const childVal = activeScope.vars[val];
              childContent = typeof childVal === 'object' ? renderElement(childVal) : childVal;
            } else {
              childContent = val;
            }
          }
        }
      });

      return `<${htmlTag}${idAttr}${classAttr}>${textContent}${childContent}</${htmlTag}>`;
    };

    const htmlSegments = finalOutputElements.map(renderElement);
    return htmlSegments.join("\n");
  }

  // Pure Application Execution Context Wrapper
  async run(config) {
    const build = { pages: {} };
    
    for (const route in config.pages) {
      const entryFile = config.pages[route];
      // Await network fetches for dependencies
      const html = await this.compilePage(entryFile);
      build.pages[route] = { html };
    }
    
    return build;
  }
}

/*const fs = require('fs').promises;

// Custom Node adapter mapping to local folder directories
const nodeReadFile = async (path) => {
  return await fs.readFile(path, 'utf8');
};

const app = new LanguageCompiler(nodeReadFile);

async function startBuild() {
  const appConfig = { pages: { "/": "./src/page.m" } };
  const result = await app.run(appConfig);
  console.log(result.pages["/"].html);
}
startBuild();*/

