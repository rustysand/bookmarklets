/*
forked from https://github.com 
Modifications from original:
- does not take a prop parameter.
- takes a placeholder parameter.
- handles concise method syntax, async methods, generator methods, and destructured arrow params
- handles fat arrow methods
- converts single-line // comments into /* ... *\/ block comments by default, or deletes all comments (single-line and block) when stripAllComments is true
- like JSON.stringify but handles functions and undefined values. 
Function returns the javascript representation of the object as a string. That means the string can be interpreted directly as javascript code to recreate the object without any additional parsing required.
*/
function processComments(code, stripAll = false) {
  if (stripAll) {
    // Matches string literals ('...', "...", `...`), block comments (/* ... */), or single-line comments (// ...)
    return code.replace(
      /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,
      function(match, stringLiteral) {
        return stringLiteral ? stringLiteral : "";
      }
    );
  }

  // Matches string literals ('...', "...", `...`) or single-line comments (// ...)
  return code.replace(
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\/\/([^\r\n]*)/g,
    function(match, stringLiteral, commentBody) {
      if (stringLiteral) return stringLiteral;
      return "/*" + commentBody.replace(/\*\//g, "* /") + " */";
    }
  );
}

function stringify(obj, placeholder = "______PLACEHOLDER______", whitespace = 2, stripAllComments = false) {
  if (typeof placeholder !== "string" || !/^\w+$/.test(placeholder))
    throw (new Error("placeholder supplied to stringify is not valid. Placeholders can consist of alphanumerics and/or underscores only.\nplaceholder: " + placeholder));

  var searchValue = '"' + placeholder + '"';
  var fns = [];
  var json = JSON.stringify(
    obj,
    function(key, value) {
      var s = JSON.stringify(key);
      if (s.search(searchValue) >= 0)
        throw (new Error("stringification aborted because the placeholder supplied to stringify was found to conflict with a key of the supplied object!\nkey:                        " + key + "\nJSON.stringify(key):         " + s + "\nplaceholder:                 " + placeholder + "\nJSON.stringify(placeholder): " + searchValue));

      if (typeof value === 'function') {
        var fstr = processComments(value.toString(), stripAllComments).trim();

        if (
          /^\s*(async\s*)?(\([^)]*\)|[a-zA-Z_$][\w$]*)\s*=>/.test(fstr) /* fat arrow function (including destructured params) */
          || /^(async\s+)?function[\s*,(]/.test(fstr) /* normal function, generator function, or concise method named "function" */
        ) {
          fns.push(fstr);
        } else if (/^async\s+\*/.test(fstr)) {
          /* async generator concise method: async *foo() {} -> async function *foo() {} */
          fns.push(fstr.replace(/^async\s+\*/, "async function *"));
        } else if (/^async\s+/.test(fstr)) {
          /* async concise method: async foo() {} -> async function foo() {} */
          fns.push(fstr.replace(/^async\s+/, "async function "));
        } else if (/^\*/.test(fstr)) {
          /* generator concise method: *foo() {} -> function *foo() {} */
          fns.push(fstr.replace(/^\*/, "function *"));
        } else {
          /* standard concise method: foo() {} -> function foo() {} */
          fns.push("function " + fstr);
        }
        return placeholder;
      }

      if (value === undefined) {
        fns.push(value);
        return placeholder;
      }

      if (typeof value === "string") {
        fns.push(JSON.stringify(value));
        return placeholder;
      }

      return value;
    },
    whitespace
  );

  json = json.replace(
    new RegExp(searchValue, 'g'),
    function(_) {
      return fns.shift();
    }
  );

  return json;
}
