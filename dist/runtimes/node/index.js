var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
    var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
    var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
    var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
    var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
    var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
    var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap2 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar2 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar2(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap2;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar2;
    exports.isSeq = isSeq;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove node");
    function visit2(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit2.BREAK = BREAK;
    visit2.SKIP = SKIP;
    visit2.REMOVE = REMOVE;
    function visit_(key, node, visitor, path) {
      const ctrl = callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visit_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = visit_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path) {
      const ctrl = await callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visitAsync_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path) {
      if (typeof visitor === "function")
        return visitor(key, node, path);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path);
      return void 0;
    }
    function replaceNode(key, path, node) {
      const parent = path[path.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit2;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit2 = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit2.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit2 = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit2.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit2 = require_visit();
    var identity = require_identity();
    var Node5 = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node5.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit2.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node5 = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node5.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match2 = tags.filter((t) => t.tag === tagName);
        const tagObj = match2.find((t) => !t.format) ?? match2[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node5 = require_Node();
    function collectionFromPath(schema, path, value) {
      let v = value;
      for (let i = path.length - 1; i >= 0; --i) {
        const k = path[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
    var Collection = class extends Node5.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path, value) {
        if (isEmptyPath(path))
          this.add(value);
        else {
          const [key, ...rest] = path;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        const [key, ...rest] = path;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str2) => str2.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str2, indent, comment) => str2.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str2.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str2) => /^(%|---|\.\.\.)/m.test(str2);
    function lineLengthOverLimit(str2, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str2.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str2[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json2 = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json2;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str2 = "";
      let start = 0;
      for (let i = 0, ch = json2[i]; ch; ch = json2[++i]) {
        if (ch === " " && json2[i + 1] === "\\" && json2[i + 2] === "n") {
          str2 += json2.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json2[i + 1]) {
            case "u":
              {
                str2 += json2.slice(start, i);
                const code = json2.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str2 += "\\0";
                    break;
                  case "0007":
                    str2 += "\\a";
                    break;
                  case "000b":
                    str2 += "\\v";
                    break;
                  case "001b":
                    str2 += "\\e";
                    break;
                  case "0085":
                    str2 += "\\N";
                    break;
                  case "00a0":
                    str2 += "\\_";
                    break;
                  case "2028":
                    str2 += "\\L";
                    break;
                  case "2029":
                    str2 += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str2 += "\\x" + code.substr(2);
                    else
                      str2 += json2.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json2[i + 2] === '"' || json2.length < minMultiLineLength) {
                i += 1;
              } else {
                str2 += json2.slice(start, i) + "\n\n";
                while (json2[i + 2] === "\\" && json2[i + 3] === "n" && json2[i + 4] !== '"') {
                  str2 += "\n";
                  i += 2;
                }
                str2 += indent;
                if (json2[i + 2] === " ")
                  str2 += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str2 = start ? str2 + json2.slice(start) : json2;
      return implicitKey ? str2 : foldFlowLines.foldFlowLines(str2, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str2 = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str2);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str2 : foldFlowLines.foldFlowLines(str2, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options2) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options2);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match2 = tags.filter((t) => t.tag === item.tag);
        if (match2.length > 0)
          return match2.find((t) => t.format === item.format) ?? match2[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match2 = tags.filter((t) => t.identify?.(obj));
        if (match2.length > 1) {
          const testMatch = match2.filter((t) => t.test);
          if (testMatch.length > 0)
            match2 = testMatch;
        }
        tagObj = match2.find((t) => t.format === item.format) ?? match2.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str2 = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str2;
      return identity.isScalar(node) || str2[0] === "{" || str2[0] === "[" ? `${props} ${str2}` : `${props}
${ctx.indent}${str2}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str2 = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str2.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str2 === "" ? "?" : explicitKey ? `? ${str2}` : str2;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str2 = `? ${str2}`;
        if (keyComment && !keyCommentDone) {
          str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str2;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(keyComment));
        str2 = `? ${str2}
${indent}:`;
      } else {
        str2 = `${str2}:`;
        if (keyComment)
          str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str2.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str2 += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str2 += stringifyComment.lineComment(str2, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str2;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options2) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify2(collection, ctx, options2);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str3 = stringify.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str3 += stringifyComment.lineComment(str3, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str3);
      }
      let str2;
      if (lines.length === 0) {
        str2 = flowChars.start + flowChars.end;
      } else {
        str2 = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str2 += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str2 += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str2;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str2 = stringify.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str2.includes("\n"));
        if (i < items.length - 1) {
          str2 += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str2.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str2 += ",";
          }
        }
        if (comment)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment));
        lines.push(str2);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str2 = start;
          for (const line of lines)
            str2 += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str2}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str2) => str2,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str2) => new Scalar.Scalar(str2[0] === "t" || str2[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str2) => str2.slice(-3).toLowerCase() === "nan" ? NaN : str2[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str2) => parseFloat(str2),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str2) {
        const node = new Scalar.Scalar(parseFloat(str2));
        const dot = str2.indexOf(".");
        if (dot !== -1 && str2[str2.length - 1] === "0")
          node.minFractionDigits = str2.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str2, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str2) : parseInt(str2.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str2) => str2,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str2) => str2 === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str2, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str2) : parseInt(str2, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str2) => parseFloat(str2),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str2, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str2)}`);
        return str2;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str2 = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str2.length);
          for (let i = 0; i < str2.length; ++i)
            buffer[i] = str2.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str2;
        if (typeof node_buffer.Buffer === "function") {
          str2 = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str2 = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str2.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str2.substr(o, lineWidth);
          }
          str2 = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str2 }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str2) => str2.slice(-3).toLowerCase() === "nan" ? NaN : str2[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str2) => parseFloat(str2.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str2) {
        const node = new Scalar.Scalar(parseFloat(str2.replace(/_/g, "")));
        const dot = str2.indexOf(".");
        if (dot !== -1) {
          const f = str2.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str2, offset, radix, { intAsBigInt }) {
      const sign = str2[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str2 = str2.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str2 = `0b${str2}`;
            break;
          case 8:
            str2 = `0o${str2}`;
            break;
          case 16:
            str2 = `0x${str2}`;
            break;
        }
        const n2 = BigInt(str2);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str2, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str2 = value.toString(radix);
        return value < 0 ? "-" + prefix + str2.substr(1) : prefix + str2;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str2, _onError, opt) => intResolve(str2, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str2, asBigInt) {
      const sign = str2[0];
      const parts = sign === "-" || sign === "+" ? str2.substring(1) : str2;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str2, _onError, { intAsBigInt }) => parseSexagesimal(str2, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str2) => parseSexagesimal(str2, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str2) {
        const match2 = str2.match(timestamp.test);
        if (!match2)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match2.map(Number);
        const millisec = match2[7] ? Number((match2[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match2[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options2) {
      const lines = [];
      let hasDirectives = options2.directives === true;
      if (options2.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify.createStringifyContext(doc, options2);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options2) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options2 === void 0 && replacer) {
          options2 = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options2);
        this.options = opt;
        let { version } = opt;
        if (options2?._directives) {
          this.directives = options2._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options2);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options2);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options2) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options2 === void 0 && replacer) {
          options2 = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options2 ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options2 = {}) {
        const k = this.createNode(key, null, options2);
        const v = this.createNode(value, null, options2);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        if (Collection.isEmptyPath(path)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        if (Collection.isEmptyPath(path))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path) {
        if (Collection.isEmptyPath(path))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        if (Collection.isEmptyPath(path)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options2 = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options2.schema instanceof Object)
          this.schema = options2.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options2));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json: json2, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json2,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options2 = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options2 && (!Number.isInteger(options2.indent) || Number(options2.indent) <= 0)) {
          const s = JSON.stringify(options2.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options2);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap2 = fc.start.source === "{";
      const fcName = isMap2 ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap2 ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap2 && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap2 && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap2 && !props.found && ctx.options.strict) {
              if (sep)
                for (const st of sep) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap2) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap2 ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content = lines[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines.push([split[i], split[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match2 = line.exec(source);
      if (!match2)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match2[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match2 = line.exec(source)) {
        const lm = match2[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match2 = last.exec(source);
      return res + sep + (match2?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw2 = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw2}`);
            res += raw2;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw2 = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw2}`);
        return raw2;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options: options2 }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options2.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options2, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options2);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options2 = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options2.version || "1.2" });
        this.options = options2;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st of sep)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove item");
    function visit2(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit2.BREAK = BREAK;
    visit2.SKIP = SKIP;
    visit2.REMOVE = REMOVE;
    visit2.itemAtPath = (cst, path) => {
      let item = cst;
      for (const [field, index] of path) {
        const tok = item?.[field];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit2.parentCollection = (cst, path) => {
      const parent = visit2.itemAtPath(cst, path.slice(0, -1));
      const field = path[path.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path, item, visitor) {
      let ctrl = visitor(item, path);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item, path);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
    }
    exports.visit = visit2;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar2 = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar2;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar.end) {
            sep = scalar.end;
            sep.push(this.sourceToken);
            delete scalar.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep = it.sep;
                  sep.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs);
              } else {
                Object.assign(it, { key: fs, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs, sep: [] });
              else if (it.sep)
                this.stack.push(fs);
              else
                Object.assign(it, { key: fs, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options2) {
      const prettyErrors = options2.prettyErrors !== false;
      const lineCounter$1 = options2.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source, options2 = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options2);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options2);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument3(source, options2 = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options2);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options2);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse(src, reviver, options2) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options2 === void 0 && reviver && typeof reviver === "object") {
        options2 = reviver;
      }
      const doc = parseDocument3(src, options2);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options2));
    }
    function stringify(value, replacer, options2) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options2 === void 0 && replacer) {
        options2 = replacer;
      }
      if (typeof options2 === "string")
        options2 = options2.length;
      if (typeof options2 === "number") {
        const indent = Math.round(options2);
        options2 = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options2 ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options2);
      return new Document.Document(value, _replacer, options2).toString(options2);
    }
    exports.parse = parse;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument3;
    exports.stringify = stringify;
  }
});

// node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/.pnpm/yaml@2.9.1/node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit2 = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit2.visit;
    exports.visitAsync = visit2.visitAsync;
  }
});

// node_modules/.pnpm/@hono+node-server@2.1.11_hono@4.13.23/node_modules/@hono/node-server/dist/constants-BLSFu_RU.mjs
var X_ALREADY_SENT = "x-hono-already-sent";

// node_modules/.pnpm/@hono+node-server@2.1.11_hono@4.13.23/node_modules/@hono/node-server/dist/index.mjs
import { STATUS_CODES, ServerResponse, createServer } from "node:http";
import { Http2ServerRequest, constants } from "node:http2";
import { Readable } from "node:stream";

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/helper/websocket/index.js
var defineWebSocketHelper = (handler) => {
  return ((...args) => {
    if (typeof args[0] === "function") {
      const [createEvents, options2] = args;
      return async function upgradeWebSocket2(c, next) {
        const result = await handler(c, await createEvents(c), options2);
        if (result) return result;
        await next();
      };
    } else {
      const [c, events, options2] = args;
      return (async () => {
        const upgraded = await handler(c, events, options2);
        if (!upgraded) throw new Error("Failed to upgrade WebSocket");
        return upgraded;
      })();
    }
  });
};

// node_modules/.pnpm/@hono+node-server@2.1.11_hono@4.13.23/node_modules/@hono/node-server/dist/index.mjs
var RequestError = class extends Error {
  constructor(message, options2) {
    super(message, options2);
    this.name = "RequestError";
  }
};
var nonJoinedHeaders = /* @__PURE__ */ new Set([
  "age",
  "authorization",
  "content-length",
  "content-type",
  "etag",
  "expires",
  "from",
  "host",
  "if-modified-since",
  "if-unmodified-since",
  "last-modified",
  "location",
  "max-forwards",
  "proxy-authorization",
  "referer",
  "retry-after",
  "server",
  "user-agent"
]);
var validHeaderName = /^[!#$%&'*+\-.^_`|~\dA-Za-z]+$/;
var isHttpWhitespace = (code) => code === 9 || code === 10 || code === 13 || code === 32;
var normalizeHeaderValue = (value) => {
  if (!isHttpWhitespace(value.charCodeAt(0)) && !isHttpWhitespace(value.charCodeAt(value.length - 1))) return value;
  let start = 0;
  let end = value.length;
  while (start < end && isHttpWhitespace(value.charCodeAt(start))) start++;
  while (end > start && isHttpWhitespace(value.charCodeAt(end - 1))) end--;
  return value.slice(start, end);
};
var forbiddenHeaderValue = /[\0\r\n]/;
var GlobalHeaders = globalThis.Headers;
var materializeHeaders = (rawHeaders, HeadersCtor = GlobalHeaders) => {
  const headers = new HeadersCtor();
  for (let i = 0; i < rawHeaders.length; i += 2) {
    const name = rawHeaders[i];
    if (!name.startsWith(":")) headers.append(name, rawHeaders[i + 1]);
  }
  return headers;
};
var RequestHeaders = class {
  #incoming;
  #rawHeaders;
  #headers;
  #invalidValue;
  constructor(incoming) {
    this.#incoming = incoming;
    if (incoming instanceof Http2ServerRequest) this.#rawHeaders = incoming.rawHeaders.slice();
  }
  get #lazyRawHeaders() {
    return this.#rawHeaders ??= this.#incoming.rawHeaders.slice();
  }
  get #native() {
    if (!this.#headers) {
      this.#headers = materializeHeaders(this.#lazyRawHeaders);
      this.#rawHeaders = void 0;
    }
    return this.#headers;
  }
  #normalizedName(name) {
    if (typeof name !== "string") return;
    if (!validHeaderName.test(name)) throw new TypeError(`Invalid header name: ${name}`);
    return name.toLowerCase();
  }
  #lookupHttp1(lowerName) {
    const headers = this.#incoming instanceof Http2ServerRequest ? void 0 : this.#incoming.headers;
    if (!headers || nonJoinedHeaders.has(lowerName) || lowerName === "set-cookie" || lowerName === "__proto__") return;
    if (!Object.hasOwn(headers, lowerName)) return null;
    const rawValue = headers[lowerName];
    if (typeof rawValue === "string") {
      const value = normalizeHeaderValue(rawValue);
      return forbiddenHeaderValue.test(value) ? void 0 : value;
    }
  }
  #lookup(rawHeaders, lowerName) {
    const separator = lowerName === "cookie" ? "; " : ", ";
    let value = null;
    for (let i = 0; i < rawHeaders.length; i += 2) {
      const rawName = rawHeaders[i];
      if (rawName.length === lowerName.length && rawName.toLowerCase() === lowerName) {
        const rawValue = normalizeHeaderValue(rawHeaders[i + 1]);
        if (forbiddenHeaderValue.test(rawValue)) {
          this.#invalidValue = true;
          return;
        }
        value = value === null ? rawValue : value + separator + rawValue;
      }
    }
    return value;
  }
  append(name, value) {
    this.#native.append(name, value);
  }
  delete(name) {
    this.#native.delete(name);
  }
  get(name) {
    const lowerName = this.#normalizedName(name);
    if (lowerName && !this.#headers && !this.#invalidValue) {
      const http1Value = this.#lookupHttp1(lowerName);
      if (http1Value !== void 0) return http1Value;
      const value = this.#lookup(this.#lazyRawHeaders, lowerName);
      if (value !== void 0) return value;
    }
    return this.#native.get(name);
  }
  has(name) {
    const lowerName = this.#normalizedName(name);
    if (lowerName && !this.#headers && !this.#invalidValue) {
      const http1Value = this.#lookupHttp1(lowerName);
      if (http1Value !== void 0) return http1Value !== null;
      const value = this.#lookup(this.#lazyRawHeaders, lowerName);
      if (value !== void 0) return value !== null;
    }
    return this.#native.has(name);
  }
  set(name, value) {
    this.#native.set(name, value);
  }
  getSetCookie() {
    return this.#native.getSetCookie();
  }
  keys() {
    return this.#native.keys();
  }
  values() {
    return this.#native.values();
  }
  entries() {
    return this.#native.entries();
  }
  forEach(callback, thisArg) {
    this.#native.forEach((value, key) => {
      callback.call(thisArg, value, key, this);
    });
  }
  [Symbol.iterator]() {
    return this.entries();
  }
};
Object.defineProperty(RequestHeaders.prototype, /* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom"), { value: function(depth, options2, inspectFn) {
  return `Headers (lightweight) ${inspectFn(Object.fromEntries(this), {
    ...options2,
    depth: depth == null ? null : depth - 1
  })}`;
} });
Object.setPrototypeOf(RequestHeaders.prototype, GlobalHeaders.prototype);
var newHeadersFromIncoming = (incoming) => globalThis.Headers === GlobalHeaders ? new RequestHeaders(incoming) : materializeHeaders(incoming.rawHeaders, globalThis.Headers);
var reValidRequestUrl = /^\/[!#$&-;=?-\[\]_a-z~]*$/;
var reDotSegment = /\/\.\.?(?:[/?#]|$)/;
var reValidHost = /^[a-z0-9._-]+(?::(?:[1-5]\d{3,4}|[6-9]\d{3}))?$/;
var validateRequestTarget = (target) => {
  const backslash = target.indexOf("\\");
  if (backslash !== -1) {
    const query = target.indexOf("?");
    if (query === -1 || backslash < query) throw new RequestError("Backslash in request path");
  }
};
var buildUrl = (scheme, host, incomingUrl) => {
  const url = `${scheme}://${host}${incomingUrl}`;
  if (!reValidHost.test(host)) {
    validateRequestTarget(incomingUrl);
    const urlObj = new URL(url);
    if (urlObj.hostname.length !== host.length && urlObj.hostname !== (host.includes(":") ? host.replace(/:\d+$/, "") : host).toLowerCase()) throw new RequestError("Invalid host header");
    return urlObj.href;
  } else if (incomingUrl.length === 0) return url + "/";
  else {
    if (incomingUrl.charCodeAt(0) !== 47) throw new RequestError("Invalid URL");
    if (!reValidRequestUrl.test(incomingUrl) || reDotSegment.test(incomingUrl)) {
      validateRequestTarget(incomingUrl);
      return new URL(url).href;
    }
    return url;
  }
};
var toRequestError = (e) => {
  if (e instanceof RequestError) return e;
  return new RequestError(e.message, { cause: e });
};
var GlobalRequest = global.Request;
var Request$1 = class Request$12 extends GlobalRequest {
  static [Symbol.hasInstance](instance) {
    if (this === Request$12) return instance instanceof GlobalRequest || Function.prototype[Symbol.hasInstance].call(this, instance);
    return Function.prototype[Symbol.hasInstance].call(this, instance);
  }
  constructor(input, options2) {
    if (typeof input === "object" && getRequestCache in input) {
      const hasReplacementBody = options2 !== void 0 && "body" in options2 && options2.body != null;
      if (input[bodyConsumedDirectlyKey] && !hasReplacementBody) throw new TypeError("Cannot construct a Request with a Request object that has already been used.");
      input = input[getRequestCache]();
    }
    if (typeof options2?.body?.getReader !== "undefined") options2.duplex ??= "half";
    super(input, options2);
  }
};
var wrapBodyStream = /* @__PURE__ */ Symbol("wrapBodyStream");
var byteExactEncodings = /* @__PURE__ */ new Set([
  "latin1",
  "binary",
  "hex",
  "base64",
  "base64url"
]);
var isByteExactEncoding = (encoding) => encoding === null || byteExactEncodings.has(encoding);
var bodyBufferedBeforeDisconnectKey = /* @__PURE__ */ Symbol("bodyBufferedBeforeDisconnect");
var bodyBufferedLengthBeforeDisconnectKey = /* @__PURE__ */ Symbol("bodyBufferedLengthBeforeDisconnect");
var toBufferChunk = (chunk, encoding) => Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding ?? "utf8");
var isRecoverableDisconnectedIncoming = (incoming) => !(incoming instanceof Http2ServerRequest) && !!incoming.complete && !!incoming.readableAborted && typeof incoming.read === "function" && isByteExactEncoding(incoming.readableEncoding);
var recordBodyBufferedBeforeDisconnect = (incoming) => {
  if (incoming.readableDidRead || !isRecoverableDisconnectedIncoming(incoming)) return;
  const incomingWithRecovery = incoming;
  incomingWithRecovery[bodyBufferedLengthBeforeDisconnectKey] ??= incoming.readableLength;
};
var readBodyBufferedBeforeDisconnect = (incoming, chunks) => {
  if (incoming.readableDidRead && !chunks || !isRecoverableDisconnectedIncoming(incoming)) return;
  const incomingWithRecovery = incoming;
  if (incomingWithRecovery[bodyBufferedBeforeDisconnectKey] !== void 0) return incomingWithRecovery[bodyBufferedBeforeDisconnectKey];
  let result;
  const errored = incoming.errored;
  if (errored && errored.code !== "ECONNRESET") result = errored;
  else if (incomingWithRecovery[bodyBufferedLengthBeforeDisconnectKey] !== void 0 && incoming.readableLength !== incomingWithRecovery[bodyBufferedLengthBeforeDisconnectKey]) result = newBodyUnusableError();
  else {
    const bodyChunks = chunks ?? [];
    let chunk;
    while ((chunk = incoming.read()) !== null) bodyChunks.push(toBufferChunk(chunk, incoming.readableEncoding));
    const buffer = bodyChunks.length === 1 ? bodyChunks[0] : Buffer.concat(bodyChunks);
    result = buffer;
    const contentLength = incoming.headers["content-length"];
    if (typeof contentLength === "string" && /^\d+$/.test(contentLength)) {
      const expectedLength = Number(contentLength);
      if (Number.isSafeInteger(expectedLength) && buffer.length !== expectedLength) result = newBodyUnusableError();
    }
  }
  incomingWithRecovery[bodyBufferedBeforeDisconnectKey] = result;
  return result;
};
var enqueueBufferedBody = (controller, buffered) => {
  if (buffered instanceof Error) {
    controller.error(buffered);
    return;
  }
  if (buffered.length > 0) controller.enqueue(buffered);
  controller.close();
};
var newRequestFromIncoming = (method, url, headers, incoming, abortController) => {
  const init = {
    method,
    headers,
    signal: abortController.signal
  };
  if (method === "TRACE") {
    init.method = "GET";
    const req = new Request$1(url, init);
    Object.defineProperty(req, "method", { get() {
      return "TRACE";
    } });
    return req;
  }
  if (!(method === "GET" || method === "HEAD")) if ("rawBody" in incoming && incoming.rawBody instanceof Buffer) init.body = new ReadableStream({ start(controller) {
    controller.enqueue(incoming.rawBody);
    controller.close();
  } });
  else if (incoming[wrapBodyStream]) {
    let reader;
    init.body = new ReadableStream({ async pull(controller) {
      try {
        if (!reader) {
          const buffered = readBodyBufferedBeforeDisconnect(incoming);
          if (buffered !== void 0) {
            enqueueBufferedBody(controller, buffered);
            return;
          }
        }
        reader ||= Readable.toWeb(incoming).getReader();
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (error) {
        controller.error(error);
      }
    } });
  } else {
    const buffered = readBodyBufferedBeforeDisconnect(incoming);
    if (buffered !== void 0) init.body = new ReadableStream({ start(controller) {
      enqueueBufferedBody(controller, buffered);
    } });
    else init.body = Readable.toWeb(incoming);
  }
  return new Request$1(url, init);
};
var getRequestCache = /* @__PURE__ */ Symbol("getRequestCache");
var requestCache = /* @__PURE__ */ Symbol("requestCache");
var incomingKey = /* @__PURE__ */ Symbol("incomingKey");
var urlKey = /* @__PURE__ */ Symbol("urlKey");
var methodKey = /* @__PURE__ */ Symbol("methodKey");
var headersKey = /* @__PURE__ */ Symbol("headersKey");
var abortControllerKey = /* @__PURE__ */ Symbol("abortControllerKey");
var getAbortController = /* @__PURE__ */ Symbol("getAbortController");
var abortRequest = /* @__PURE__ */ Symbol("abortRequest");
var bodyBufferKey = /* @__PURE__ */ Symbol("bodyBuffer");
var bodyReadPromiseKey = /* @__PURE__ */ Symbol("bodyReadPromise");
var bodyConsumedDirectlyKey = /* @__PURE__ */ Symbol("bodyConsumedDirectly");
var bodyLockReaderKey = /* @__PURE__ */ Symbol("bodyLockReader");
var abortReasonKey = /* @__PURE__ */ Symbol("abortReason");
var newBodyUnusableError = () => {
  return /* @__PURE__ */ new TypeError("Body is unusable");
};
var rejectBodyUnusable = () => {
  return Promise.reject(newBodyUnusableError());
};
var textDecoder = new TextDecoder();
var consumeBodyDirectOnce = (request) => {
  if (request[bodyConsumedDirectlyKey]) return rejectBodyUnusable();
  request[bodyConsumedDirectlyKey] = true;
};
var toArrayBuffer = (buf) => {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
};
var contentType = (request) => {
  return (request[headersKey] ||= newHeadersFromIncoming(request[incomingKey])).get("content-type") || "";
};
var methodTokenRegExp = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
var normalizeIncomingMethod = (method) => {
  if (typeof method !== "string" || method.length === 0) return "GET";
  switch (method) {
    case "DELETE":
    case "GET":
    case "HEAD":
    case "OPTIONS":
    case "PATCH":
    case "POST":
    case "PUT":
    case "QUERY":
      return method;
  }
  const upper = method.toUpperCase();
  switch (upper) {
    case "DELETE":
    case "GET":
    case "HEAD":
    case "OPTIONS":
    case "POST":
    case "PUT":
      return upper;
    default:
      return method;
  }
};
var validateDirectReadMethod = (method) => {
  if (!methodTokenRegExp.test(method)) return /* @__PURE__ */ new TypeError(`'${method}' is not a valid HTTP method.`);
  const normalized = method.toUpperCase();
  if (normalized === "CONNECT" || normalized === "TRACK" || normalized === "TRACE" && method !== "TRACE") return /* @__PURE__ */ new TypeError(`'${method}' HTTP method is unsupported.`);
};
var readBodyWithFastPath = (request, method, fromBuffer) => {
  if (request[bodyConsumedDirectlyKey]) return rejectBodyUnusable();
  const methodName = request.method;
  if (methodName === "GET" || methodName === "HEAD") return request[getRequestCache]()[method]();
  const methodValidationError = validateDirectReadMethod(methodName);
  if (methodValidationError) return Promise.reject(methodValidationError);
  if (request[requestCache]) {
    if (methodName !== "TRACE") return request[requestCache][method]();
  }
  const alreadyUsedError = consumeBodyDirectOnce(request);
  if (alreadyUsedError) return alreadyUsedError;
  const raw2 = readRawBodyIfAvailable(request);
  if (raw2) {
    const result = Promise.resolve(fromBuffer(raw2, request));
    request[bodyBufferKey] = void 0;
    return result;
  }
  return readBodyDirect(request).then((buf) => {
    const result = fromBuffer(buf, request);
    request[bodyBufferKey] = void 0;
    return result;
  });
};
var readRawBodyIfAvailable = (request) => {
  const incoming = request[incomingKey];
  if ("rawBody" in incoming && incoming.rawBody instanceof Buffer) return incoming.rawBody;
};
var normalizeAbortError = (request, incoming) => {
  if (incoming.errored) return incoming.errored;
  const reason = request[abortReasonKey];
  if (reason !== void 0) return reason instanceof Error ? reason : new Error(String(reason));
  return /* @__PURE__ */ new Error("Client connection prematurely closed.");
};
var readBodyDirect = (request) => {
  if (request[bodyBufferKey]) return Promise.resolve(request[bodyBufferKey]);
  if (request[bodyReadPromiseKey]) return request[bodyReadPromiseKey];
  const incoming = request[incomingKey];
  if (incoming.readableDidRead) return rejectBodyUnusable();
  const buffered = readBodyBufferedBeforeDisconnect(incoming);
  if (buffered !== void 0) {
    if (buffered instanceof Error) return Promise.reject(buffered);
    request[bodyBufferKey] = buffered;
    return Promise.resolve(buffered);
  }
  const promise = new Promise((resolve, reject) => {
    const chunks = [];
    let settled2 = false;
    const finish = (callback) => {
      if (settled2) return;
      settled2 = true;
      cleanup();
      callback();
    };
    const recoverCompleteBodyAfterDisconnect = (error) => {
      const streamError = incoming.errored ?? error;
      if (!isRecoverableDisconnectedIncoming(incoming) || streamError && streamError.code !== "ECONNRESET") return false;
      finish(() => {
        const recovered = readBodyBufferedBeforeDisconnect(incoming, chunks);
        if (recovered instanceof Error) reject(recovered);
        else if (recovered === void 0) reject(error ?? normalizeAbortError(request, incoming));
        else {
          request[bodyBufferKey] = recovered;
          resolve(recovered);
        }
      });
      return true;
    };
    const onData = (chunk) => {
      chunks.push(toBufferChunk(chunk, incoming.readableEncoding));
    };
    const onEnd = () => {
      finish(() => {
        const buffer = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
        request[bodyBufferKey] = buffer;
        resolve(buffer);
      });
    };
    const onError = (error) => {
      if (recoverCompleteBodyAfterDisconnect(error)) return;
      finish(() => {
        reject(error);
      });
    };
    const onClose = () => {
      if (incoming.readableEnded) {
        onEnd();
        return;
      }
      if (recoverCompleteBodyAfterDisconnect()) return;
      finish(() => {
        reject(normalizeAbortError(request, incoming));
      });
    };
    const cleanup = () => {
      incoming.off("data", onData);
      incoming.off("end", onEnd);
      incoming.off("error", onError);
      incoming.off("close", onClose);
      request[bodyReadPromiseKey] = void 0;
    };
    incoming.on("data", onData);
    incoming.on("end", onEnd);
    incoming.on("error", onError);
    incoming.on("close", onClose);
    queueMicrotask(() => {
      if (settled2) return;
      if (incoming.readableEnded) onEnd();
      else if (incoming.errored) onError(incoming.errored);
      else if (incoming.destroyed) onClose();
    });
  });
  request[bodyReadPromiseKey] = promise;
  return promise;
};
var requestPrototype = {
  get method() {
    return this[methodKey];
  },
  get url() {
    return this[urlKey];
  },
  get headers() {
    return this[headersKey] ||= newHeadersFromIncoming(this[incomingKey]);
  },
  [abortRequest](reason) {
    if (this[abortReasonKey] === void 0) this[abortReasonKey] = reason;
    const abortController = this[abortControllerKey];
    if (abortController && !abortController.signal.aborted) abortController.abort(reason);
  },
  [getAbortController]() {
    this[abortControllerKey] ||= new AbortController();
    if (this[abortReasonKey] !== void 0 && !this[abortControllerKey].signal.aborted) this[abortControllerKey].abort(this[abortReasonKey]);
    return this[abortControllerKey];
  },
  [getRequestCache]() {
    const abortController = this[getAbortController]();
    if (this[requestCache]) return this[requestCache];
    const method = this.method;
    if (this[bodyConsumedDirectlyKey] && !(method === "GET" || method === "HEAD")) {
      this[bodyBufferKey] = void 0;
      const init = {
        method: method === "TRACE" ? "GET" : method,
        headers: this.headers,
        signal: abortController.signal
      };
      if (method !== "TRACE") {
        init.body = new ReadableStream({ start(c) {
          c.close();
        } });
        init.duplex = "half";
      }
      const req = new Request$1(this[urlKey], init);
      if (method === "TRACE") Object.defineProperty(req, "method", { get() {
        return "TRACE";
      } });
      return this[requestCache] = req;
    }
    return this[requestCache] = newRequestFromIncoming(this.method, this[urlKey], this.headers, this[incomingKey], abortController);
  },
  get body() {
    if (!this[bodyConsumedDirectlyKey]) return this[getRequestCache]().body;
    const request = this[getRequestCache]();
    if (!this[bodyLockReaderKey] && request.body) this[bodyLockReaderKey] = request.body.getReader();
    return request.body;
  },
  get bodyUsed() {
    if (this[bodyConsumedDirectlyKey]) return true;
    if (this[requestCache]) return this[requestCache].bodyUsed;
    return false;
  }
};
Object.defineProperty(requestPrototype, "signal", { get() {
  return this[getAbortController]().signal;
} });
[
  "cache",
  "credentials",
  "destination",
  "duplex",
  "integrity",
  "mode",
  "redirect",
  "referrer",
  "referrerPolicy",
  "keepalive"
].forEach((k) => {
  Object.defineProperty(requestPrototype, k, { get() {
    return this[getRequestCache]()[k];
  } });
});
["clone", "formData"].forEach((k) => {
  Object.defineProperty(requestPrototype, k, { value: function() {
    if (this[bodyConsumedDirectlyKey]) {
      if (k === "clone") throw newBodyUnusableError();
      return rejectBodyUnusable();
    }
    return this[getRequestCache]()[k]();
  } });
});
Object.defineProperty(requestPrototype, "text", { value: function() {
  return readBodyWithFastPath(this, "text", (buf) => textDecoder.decode(buf));
} });
Object.defineProperty(requestPrototype, "arrayBuffer", { value: function() {
  return readBodyWithFastPath(this, "arrayBuffer", (buf) => toArrayBuffer(buf));
} });
Object.defineProperty(requestPrototype, "blob", { value: function() {
  return readBodyWithFastPath(this, "blob", (buf, request) => {
    const type = contentType(request);
    const init = type ? { headers: { "content-type": type } } : void 0;
    return new Response(buf, init).blob();
  });
} });
Object.defineProperty(requestPrototype, "bytes", { value: function() {
  return this.arrayBuffer().then((buf) => new Uint8Array(buf));
} });
Object.defineProperty(requestPrototype, "json", { value: function() {
  if (this[bodyConsumedDirectlyKey]) return rejectBodyUnusable();
  return this.text().then(JSON.parse);
} });
Object.defineProperty(requestPrototype, /* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom"), { value: function(depth, options2, inspectFn) {
  return `Request (lightweight) ${inspectFn({
    method: this.method,
    url: this.url,
    headers: this.headers,
    nativeRequest: this[requestCache]
  }, {
    ...options2,
    depth: depth == null ? null : depth - 1
  })}`;
} });
Object.setPrototypeOf(requestPrototype, Request$1.prototype);
var newRequest = (incoming, defaultHostname) => {
  const req = Object.create(requestPrototype);
  req[incomingKey] = incoming;
  req[methodKey] = normalizeIncomingMethod(incoming.method);
  const incomingUrl = incoming.url || "";
  if (incomingUrl[0] !== "/" && (incomingUrl.startsWith("http://") || incomingUrl.startsWith("https://"))) {
    if (incoming instanceof Http2ServerRequest) throw new RequestError("Absolute URL for :path is not allowed in HTTP/2");
    try {
      validateRequestTarget(incomingUrl);
      req[urlKey] = new URL(incomingUrl).href;
    } catch (e) {
      throw new RequestError("Invalid absolute URL", { cause: e });
    }
    return req;
  }
  const host = (incoming instanceof Http2ServerRequest ? incoming.authority : incoming.headers.host) || defaultHostname;
  if (!host) throw new RequestError("Missing host header");
  let scheme;
  if (incoming instanceof Http2ServerRequest) {
    scheme = incoming.scheme;
    if (!(scheme === "http" || scheme === "https")) throw new RequestError("Unsupported scheme");
  } else scheme = incoming.socket && incoming.socket.encrypted ? "https" : "http";
  try {
    req[urlKey] = buildUrl(scheme, host, incomingUrl);
  } catch (e) {
    if (e instanceof RequestError) throw e;
    else throw new RequestError("Invalid URL", { cause: e });
  }
  return req;
};
var defaultContentType = "text/plain; charset=UTF-8";
var responseCache = /* @__PURE__ */ Symbol("responseCache");
var getResponseCache = /* @__PURE__ */ Symbol("getResponseCache");
var cacheKey = /* @__PURE__ */ Symbol("cache");
var GlobalResponse = global.Response;
var Response$1 = class Response$12 {
  #body;
  #init;
  static [Symbol.hasInstance](instance) {
    if (this === Response$12) return instance instanceof GlobalResponse || Function.prototype[Symbol.hasInstance].call(this, instance);
    return Function.prototype[Symbol.hasInstance].call(this, instance);
  }
  [getResponseCache]() {
    const cache = this[cacheKey];
    const liveHeaders = cache && cache[2] instanceof Headers ? cache[2] : void 0;
    delete this[cacheKey];
    return this[responseCache] ||= new GlobalResponse(this.#body, liveHeaders ? {
      status: this.#init?.status,
      statusText: this.#init?.statusText,
      headers: liveHeaders
    } : this.#init);
  }
  constructor(body, init) {
    let headers;
    this.#body = body;
    if (init instanceof GlobalResponse) {
      const cachedGlobalResponse = init[responseCache];
      if (cachedGlobalResponse) {
        this.#init = cachedGlobalResponse;
        this[getResponseCache]();
        return;
      }
      this.#init = #init in init ? init.#init : init;
      headers = new Headers(init.headers);
    } else this.#init = init;
    if (body == null || typeof body === "string" || typeof body?.getReader !== "undefined" || body instanceof Blob || body instanceof Uint8Array) this[cacheKey] = [
      init?.status || 200,
      body ?? null,
      headers || init?.headers
    ];
  }
  get headers() {
    const cache = this[cacheKey];
    if (cache) {
      if (!(cache[2] instanceof Headers)) cache[2] = new Headers(cache[2] || (cache[1] === null ? void 0 : { "content-type": defaultContentType }));
      return cache[2];
    }
    return this[getResponseCache]().headers;
  }
  get status() {
    return this[cacheKey]?.[0] ?? this[getResponseCache]().status;
  }
  get ok() {
    const status = this.status;
    return status >= 200 && status < 300;
  }
};
[
  "body",
  "bodyUsed",
  "redirected",
  "statusText",
  "trailers",
  "type",
  "url"
].forEach((k) => {
  Object.defineProperty(Response$1.prototype, k, { get() {
    return this[getResponseCache]()[k];
  } });
});
[
  "arrayBuffer",
  "blob",
  "bytes",
  "clone",
  "formData",
  "json",
  "text"
].forEach((k) => {
  Object.defineProperty(Response$1.prototype, k, { value: function() {
    return this[getResponseCache]()[k]();
  } });
});
Object.defineProperty(Response$1.prototype, /* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom"), { value: function(depth, options2, inspectFn) {
  return `Response (lightweight) ${inspectFn({
    status: this.status,
    headers: this.headers,
    ok: this.ok,
    nativeResponse: this[responseCache]
  }, {
    ...options2,
    depth: depth == null ? null : depth - 1
  })}`;
} });
Object.setPrototypeOf(Response$1, GlobalResponse);
Object.setPrototypeOf(Response$1.prototype, GlobalResponse.prototype);
var validRedirectUrl = /^https?:\/\/[!#-;=?-[\]_a-z~A-Z]+$/;
var parseRedirectUrl = (url) => {
  if (url instanceof URL) return url.href;
  if (validRedirectUrl.test(url)) return url;
  return new URL(url).href;
};
var validRedirectStatuses = /* @__PURE__ */ new Set([
  301,
  302,
  303,
  307,
  308
]);
Object.defineProperty(Response$1, "redirect", {
  value: function redirect(url, status = 302) {
    if (!validRedirectStatuses.has(status)) throw new RangeError("Invalid status code");
    return new Response$1(null, {
      status,
      headers: { location: parseRedirectUrl(url) }
    });
  },
  writable: true,
  configurable: true
});
Object.defineProperty(Response$1, "json", {
  value: function json(data, init) {
    const body = JSON.stringify(data);
    if (body === void 0) throw new TypeError("The data is not JSON serializable");
    const initHeaders = init?.headers;
    let headers;
    if (initHeaders) {
      headers = new Headers(initHeaders);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    } else headers = { "content-type": "application/json" };
    return new Response$1(body, {
      status: init?.status ?? 200,
      statusText: init?.statusText,
      headers
    });
  },
  writable: true,
  configurable: true
});
async function readWithoutBlocking(readPromise) {
  return Promise.race([readPromise, Promise.resolve().then(() => Promise.resolve(void 0))]);
}
function writeFromReadableStreamDefaultReader(reader, writable, currentReadPromise) {
  const cancel = (error) => {
    reader.cancel(error).catch(() => {
    });
  };
  const stream = writable.stream;
  if (writable.destroyed || stream?.closed || stream?.destroyed) {
    cancel();
    return reader.closed;
  }
  writable.on("close", cancel);
  writable.on("error", cancel);
  (currentReadPromise ?? reader.read()).then(flow, handleStreamError);
  return reader.closed.finally(() => {
    writable.off("close", cancel);
    writable.off("error", cancel);
  });
  function handleStreamError(error) {
    if (error) writable.destroy(error);
  }
  function onDrain() {
    reader.read().then(flow, handleStreamError);
  }
  function flow({ done, value }) {
    try {
      if (done) writable.end();
      else if (!writable.write(value)) writable.once("drain", onDrain);
      else reader.read().then(flow, handleStreamError);
    } catch (e) {
      handleStreamError(e);
    }
  }
}
function writeFromReadableStream(stream, writable) {
  if (stream.locked) throw new TypeError("ReadableStream is locked.");
  else if (writable.destroyed) {
    stream.cancel().catch(() => {
    });
    return;
  }
  return writeFromReadableStreamDefaultReader(stream.getReader(), writable);
}
var buildOutgoingHttpHeaders = (headers, defaultContentType2) => {
  const res = {};
  if (!(headers instanceof Headers)) headers = new Headers(headers ?? void 0);
  if (headers.has("set-cookie")) {
    const cookies = [];
    for (const [k, v] of headers) if (k === "set-cookie") cookies.push(v);
    else res[k] = v;
    if (cookies.length > 0) res["set-cookie"] = cookies;
  } else for (const [k, v] of headers) res[k] = v;
  if (defaultContentType2) res["content-type"] ??= defaultContentType2;
  return res;
};
var outgoingEnded = /* @__PURE__ */ Symbol("outgoingEnded");
var incomingDraining = /* @__PURE__ */ Symbol("incomingDraining");
var DRAIN_TIMEOUT_MS = 500;
var MAX_DRAIN_BYTES = 64 * 1024 * 1024;
var drainIncoming = (incoming) => {
  const incomingWithDrainState = incoming;
  if (incoming.destroyed || incomingWithDrainState[incomingDraining]) return;
  incomingWithDrainState[incomingDraining] = true;
  if (incoming instanceof Http2ServerRequest) {
    try {
      incoming.stream?.close?.(constants.NGHTTP2_NO_ERROR);
    } catch {
    }
    return;
  }
  let bytesRead = 0;
  const cleanup = () => {
    clearTimeout(timer);
    incoming.off("data", onData);
    incoming.off("end", cleanup);
    incoming.off("error", cleanup);
  };
  const forceClose = () => {
    cleanup();
    const socket = incoming.socket;
    if (socket && !socket.destroyed) {
      if (typeof socket.destroySoon === "function") socket.destroySoon();
      else if (typeof socket.destroy === "function") socket.destroy();
    }
  };
  const timer = setTimeout(forceClose, DRAIN_TIMEOUT_MS);
  timer.unref?.();
  const onData = (chunk) => {
    bytesRead += chunk.length;
    if (bytesRead > MAX_DRAIN_BYTES) forceClose();
  };
  incoming.on("data", onData);
  incoming.on("end", cleanup);
  incoming.on("error", cleanup);
  incoming.resume();
};
var makeCloseHandler = (req, incoming, outgoing, needsBodyCleanup) => () => {
  if (incoming.errored) {
    recordBodyBufferedBeforeDisconnect(incoming);
    req[abortRequest](incoming.errored.toString());
  } else if (!outgoing.writableFinished || incoming instanceof Http2ServerRequest && incoming.aborted) {
    recordBodyBufferedBeforeDisconnect(incoming);
    req[abortRequest]("Client connection prematurely closed.");
  }
  if (needsBodyCleanup && !incoming.readableEnded) setTimeout(() => {
    if (!incoming.readableEnded) setTimeout(() => {
      drainIncoming(incoming);
    });
  });
};
var isImmediateCacheableResponse = (res) => {
  if (!(cacheKey in res)) return false;
  const body = res[cacheKey][1];
  return body === null || typeof body === "string" || body instanceof Uint8Array;
};
var handleRequestError = () => new Response(null, { status: 400 });
var handleFetchError = (e) => new Response(null, { status: e instanceof Error && (e.name === "TimeoutError" || e.constructor.name === "TimeoutError") ? 504 : 500 });
var handleResponseError = (e, outgoing) => {
  const err = e instanceof Error ? e : new Error("unknown error", { cause: e });
  if (err.code === "ERR_STREAM_PREMATURE_CLOSE") console.info("The user aborted a request.");
  else {
    console.error(e);
    if (!outgoing.headersSent) {
      if (outgoing instanceof ServerResponse) outgoing._contentLength = null;
      outgoing.writeHead(500, { "Content-Type": "text/plain" });
    }
    outgoing.end(`Error: ${err.message}`);
    outgoing.destroy(err);
  }
};
var flushHeaders = (outgoing) => {
  if ("flushHeaders" in outgoing && outgoing.writable) outgoing.flushHeaders();
};
var trySetContentLength = (outgoing, status, length) => {
  const http1 = outgoing;
  if (http1._contentLength === null && http1._hasBody && http1.useChunkedEncodingByDefault && !http1._removedContLen && status >= 200 && status !== 204 && status !== 304 && !outgoing.hasHeader("content-length") && !outgoing.hasHeader("transfer-encoding") && !outgoing.hasHeader("trailer")) {
    http1._contentLength = length;
    return true;
  }
  return false;
};
var writeDefaultHeaders = (outgoing, status, length) => {
  if (trySetContentLength(outgoing, status, length)) outgoing.writeHead(status, { "Content-Type": defaultContentType });
  else outgoing.writeHead(status, {
    "Content-Type": defaultContentType,
    "Content-Length": length
  });
};
var responseViaCache = async (res, outgoing) => {
  let [status, body, header] = res[cacheKey];
  if (!header) {
    if (body === null) {
      outgoing.writeHead(status);
      outgoing.end();
    } else if (typeof body === "string") {
      writeDefaultHeaders(outgoing, status, Buffer.byteLength(body));
      outgoing.end(body);
    } else if (body instanceof Uint8Array) {
      writeDefaultHeaders(outgoing, status, body.byteLength);
      outgoing.end(body);
    } else if (body instanceof Blob) {
      writeDefaultHeaders(outgoing, status, body.size);
      outgoing.end(new Uint8Array(await body.arrayBuffer()));
    } else {
      outgoing.writeHead(status, { "Content-Type": defaultContentType });
      flushHeaders(outgoing);
      await writeFromReadableStream(body, outgoing)?.catch((e) => handleResponseError(e, outgoing));
    }
    outgoing[outgoingEnded]?.();
    return;
  }
  let hasContentLength = false;
  let plainHeaders = false;
  let canAutoLength = true;
  if (header instanceof Headers) {
    hasContentLength = header.has("content-length");
    header = buildOutgoingHttpHeaders(header, body === null ? void 0 : defaultContentType);
  } else if (Array.isArray(header)) {
    const headerObj = new Headers(header);
    hasContentLength = headerObj.has("content-length");
    header = buildOutgoingHttpHeaders(headerObj, body === null ? void 0 : defaultContentType);
  } else {
    plainHeaders = true;
    for (const key in header) {
      if (key.length === 14 && key.toLowerCase() === "content-length") {
        hasContentLength = true;
        break;
      }
      if (key.length === 17 && key.toLowerCase() === "transfer-encoding" || key.length === 7 && key.toLowerCase() === "trailer") canAutoLength = false;
    }
  }
  if (!hasContentLength) {
    let length;
    if (typeof body === "string") length = Buffer.byteLength(body);
    else if (body instanceof Uint8Array) length = body.byteLength;
    else if (body instanceof Blob) length = body.size;
    if (length !== void 0 && (!plainHeaders || !canAutoLength || !trySetContentLength(outgoing, status, length))) {
      if (plainHeaders) header = { ...header };
      header["Content-Length"] = length;
    }
  }
  outgoing.writeHead(status, header);
  if (body == null) outgoing.end();
  else if (typeof body === "string" || body instanceof Uint8Array) outgoing.end(body);
  else if (body instanceof Blob) outgoing.end(new Uint8Array(await body.arrayBuffer()));
  else {
    flushHeaders(outgoing);
    await writeFromReadableStream(body, outgoing)?.catch((e) => handleResponseError(e, outgoing));
  }
  outgoing[outgoingEnded]?.();
};
var isPromise = (res) => typeof res.then === "function";
var responseViaResponseObject = async (res, outgoing, options2 = {}) => {
  if (isPromise(res)) if (options2.errorHandler) try {
    res = await res;
  } catch (err) {
    const errRes = await options2.errorHandler(err);
    if (!errRes) return;
    res = errRes;
  }
  else res = await res.catch(handleFetchError);
  if (cacheKey in res) return responseViaCache(res, outgoing);
  const resHeaderRecord = buildOutgoingHttpHeaders(res.headers, res.body === null ? void 0 : defaultContentType);
  if (res.body) {
    const reader = res.body.getReader();
    const values = [];
    let done = false;
    let currentReadPromise = void 0;
    if (resHeaderRecord["transfer-encoding"] !== "chunked") {
      let maxReadCount = 2;
      for (let i = 0; i < maxReadCount; i++) {
        currentReadPromise ||= reader.read();
        const chunk = await readWithoutBlocking(currentReadPromise);
        if (!chunk) {
          if (i === 1) {
            await new Promise((resolve) => setTimeout(resolve));
            maxReadCount = 3;
            continue;
          }
          break;
        }
        currentReadPromise = void 0;
        if (chunk.value) values.push(chunk.value);
        if (chunk.done) {
          done = true;
          break;
        }
      }
      if (done && !("content-length" in resHeaderRecord)) resHeaderRecord["content-length"] = values.reduce((acc, value) => acc + value.length, 0);
    }
    outgoing.writeHead(res.status, resHeaderRecord);
    values.forEach((value) => {
      outgoing.write(value);
    });
    if (done) outgoing.end();
    else {
      if (values.length === 0) flushHeaders(outgoing);
      await writeFromReadableStreamDefaultReader(reader, outgoing, currentReadPromise);
    }
  } else if (resHeaderRecord[X_ALREADY_SENT]) {
  } else {
    outgoing.writeHead(res.status, resHeaderRecord);
    outgoing.end();
  }
  outgoing[outgoingEnded]?.();
};
var getRequestListener = (fetchCallback, options2 = {}) => {
  const autoCleanupIncoming = options2.autoCleanupIncoming ?? true;
  if (options2.overrideGlobalObjects !== false && global.Request !== Request$1) {
    Object.defineProperty(global, "Request", { value: Request$1 });
    Object.defineProperty(global, "Response", { value: Response$1 });
  }
  return async (incoming, outgoing) => {
    let res, req;
    let needsBodyCleanup = false;
    let closeHandlerAttached = false;
    const ensureCloseHandler = () => {
      if (!req || closeHandlerAttached) return;
      closeHandlerAttached = true;
      outgoing.on("close", makeCloseHandler(req, incoming, outgoing, needsBodyCleanup));
    };
    try {
      req = newRequest(incoming, options2.hostname);
      needsBodyCleanup = autoCleanupIncoming && !(incoming.method === "GET" || incoming.method === "HEAD");
      if (needsBodyCleanup) {
        incoming[wrapBodyStream] = true;
        if (incoming instanceof Http2ServerRequest) outgoing[outgoingEnded] = () => {
          if (!incoming.readableEnded) setTimeout(() => {
            if (!incoming.readableEnded) setTimeout(() => {
              incoming.destroy();
              outgoing.destroy();
            });
          });
        };
      }
      res = fetchCallback(req, {
        incoming,
        outgoing
      });
      if (!isPromise(res) && isImmediateCacheableResponse(res)) {
        if (needsBodyCleanup && !incoming.readableEnded) outgoing.once("finish", () => {
          if (!incoming.readableEnded) drainIncoming(incoming);
        });
        return responseViaCache(res, outgoing);
      }
      ensureCloseHandler();
    } catch (e) {
      if (!res) if (options2.errorHandler) {
        ensureCloseHandler();
        res = await options2.errorHandler(req ? e : toRequestError(e));
        if (!res) return;
      } else if (!req) res = handleRequestError();
      else res = handleFetchError(e);
      else return handleResponseError(e, outgoing);
    }
    try {
      return await responseViaResponseObject(res, outgoing, options2);
    } catch (e) {
      return handleResponseError(e, outgoing);
    }
  };
};
var CloseEvent = globalThis.CloseEvent ?? class extends Event {
  #eventInitDict;
  constructor(type, eventInitDict = {}) {
    super(type, eventInitDict);
    this.#eventInitDict = eventInitDict;
  }
  get wasClean() {
    return this.#eventInitDict.wasClean ?? false;
  }
  get code() {
    return this.#eventInitDict.code ?? 0;
  }
  get reason() {
    return this.#eventInitDict.reason ?? "";
  }
};
var ErrorEvent = globalThis.ErrorEvent ?? class extends Event {
  #eventInitDict;
  constructor(type, eventInitDict = {}) {
    super(type, eventInitDict);
    this.#eventInitDict = eventInitDict;
  }
  get message() {
    return this.#eventInitDict.message ?? "";
  }
  get filename() {
    return this.#eventInitDict.filename ?? "";
  }
  get lineno() {
    return this.#eventInitDict.lineno ?? 0;
  }
  get colno() {
    return this.#eventInitDict.colno ?? 0;
  }
  get error() {
    return this.#eventInitDict.error ?? null;
  }
};
var generateConnectionSymbol = () => /* @__PURE__ */ Symbol("connection");
var CONNECTION_SYMBOL_KEY = /* @__PURE__ */ Symbol("CONNECTION_SYMBOL_KEY");
var WAIT_FOR_WEBSOCKET_SYMBOL = /* @__PURE__ */ Symbol("WAIT_FOR_WEBSOCKET_SYMBOL");
var responseHeadersToSkip = /* @__PURE__ */ new Set([
  "connection",
  "content-length",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "sec-websocket-accept",
  "sec-websocket-extensions",
  "sec-websocket-protocol"
]);
var appendResponseHeaders = (headers, responseHeaders) => {
  if (!responseHeaders) return;
  responseHeaders.forEach((value, key) => {
    if (responseHeadersToSkip.has(key.toLowerCase())) return;
    headers.push(`${key}: ${value}`);
  });
};
var rejectUpgradeRequest = (socket, status, responseHeaders) => {
  if (socket.destroyed) return;
  const responseLines = ["Connection: close", "Content-Length: 0"];
  appendResponseHeaders(responseLines, responseHeaders);
  socket.end(`HTTP/1.1 ${status.toString()} ${STATUS_CODES[status] ?? ""}\r
${responseLines.join("\r\n")}\r
\r
`);
};
var createUpgradeRequest = (request) => {
  const protocol = request.socket.encrypted ? "https" : "http";
  const incomingUrl = request.url ?? "/";
  let url;
  if (incomingUrl[0] !== "/" && (incomingUrl.startsWith("http://") || incomingUrl.startsWith("https://"))) {
    validateRequestTarget(incomingUrl);
    url = new URL(incomingUrl).href;
  } else url = buildUrl(protocol, request.headers.host ?? "localhost", incomingUrl);
  const headers = new Headers();
  for (const key in request.headers) {
    const value = request.headers[key];
    if (!value) continue;
    headers.append(key, Array.isArray(value) ? value[0] : value);
  }
  return new Request(url, { headers });
};
var setupWebSocket = (options2) => {
  const { server, fetchCallback, wss } = options2;
  const waiterMap = /* @__PURE__ */ new Map();
  wss.on("connection", (ws, request) => {
    const waiter = waiterMap.get(request);
    if (waiter) {
      waiter.resolve(ws);
      waiterMap.delete(request);
    }
  });
  const rejectWaiter = (request) => {
    const waiter = waiterMap.get(request);
    if (waiter) {
      waiterMap.delete(request);
      waiter.reject(/* @__PURE__ */ new Error("WebSocket handshake aborted"));
    }
  };
  const waitForWebSocket = (request, connectionSymbol) => {
    return new Promise((resolve, reject) => {
      waiterMap.set(request, {
        resolve,
        reject,
        connectionSymbol
      });
    });
  };
  server.on("upgrade", async (request, socket, head) => {
    const ignoreSocketError = () => {
    };
    socket.on("error", ignoreSocketError);
    if (request.headers.upgrade?.toLowerCase() !== "websocket") {
      if (server.listenerCount("upgrade") === 1) rejectUpgradeRequest(socket, 400);
      return;
    }
    const reclaimWaiterOnClose = () => rejectWaiter(request);
    socket.once("close", reclaimWaiterOnClose);
    const env = {
      incoming: request,
      outgoing: void 0,
      wss,
      [WAIT_FOR_WEBSOCKET_SYMBOL]: waitForWebSocket
    };
    let status = 400;
    let responseHeaders;
    try {
      const response = await fetchCallback(createUpgradeRequest(request), env);
      if (response instanceof Response) {
        status = response.status;
        responseHeaders = response.headers;
      }
    } catch (error) {
      if (server.listenerCount("upgrade") === 1) rejectUpgradeRequest(socket, error instanceof RequestError ? 400 : 500);
      return;
    }
    if (socket.destroyed) {
      rejectWaiter(request);
      return;
    }
    const waiter = waiterMap.get(request);
    if (!waiter || waiter.connectionSymbol !== env[CONNECTION_SYMBOL_KEY]) {
      rejectWaiter(request);
      if (server.listenerCount("upgrade") === 1) rejectUpgradeRequest(socket, status, responseHeaders);
      return;
    }
    const addResponseHeaders = (headers) => {
      appendResponseHeaders(headers, responseHeaders);
    };
    wss.on("headers", addResponseHeaders);
    try {
      wss.handleUpgrade(request, socket, head, (ws) => {
        socket.off("close", reclaimWaiterOnClose);
        socket.off("error", ignoreSocketError);
        wss.emit("connection", ws, request);
      });
    } finally {
      wss.off("headers", addResponseHeaders);
    }
  });
  server.on("close", () => {
    wss.close();
  });
};
var upgradeWebSocket = defineWebSocketHelper(async (c, events, options2) => {
  if (c.req.header("upgrade")?.toLowerCase() !== "websocket") return;
  const env = c.env;
  const waitForWebSocket = env[WAIT_FOR_WEBSOCKET_SYMBOL];
  if (!waitForWebSocket || !env.incoming) return new Response(null, { status: 500 });
  const connectionSymbol = generateConnectionSymbol();
  env[CONNECTION_SYMBOL_KEY] = connectionSymbol;
  (async () => {
    let ws;
    try {
      ws = await waitForWebSocket(env.incoming, connectionSymbol);
    } catch {
      return;
    }
    const messagesReceivedInStarting = [];
    const bufferMessage = (data, isBinary) => {
      messagesReceivedInStarting.push([data, isBinary]);
    };
    ws.on("message", bufferMessage);
    const ctx = {
      binaryType: "arraybuffer",
      close(code, reason) {
        ws.close(code, reason);
      },
      protocol: ws.protocol,
      raw: ws,
      get readyState() {
        return ws.readyState;
      },
      send(source, opts) {
        ws.send(source, { compress: opts?.compress });
      },
      url: new URL(c.req.url)
    };
    try {
      events?.onOpen?.(new Event("open"), ctx);
    } catch (e) {
      (options2?.onError ?? console.error)(e);
    }
    const handleMessage = (data, isBinary) => {
      const datas = Array.isArray(data) ? data : [data];
      for (const data2 of datas) try {
        events?.onMessage?.(new MessageEvent("message", { data: isBinary ? data2 instanceof ArrayBuffer ? data2 : data2.buffer.slice(data2.byteOffset, data2.byteOffset + data2.byteLength) : typeof data2 === "string" ? data2 : Buffer.from(data2).toString("utf-8") }), ctx);
      } catch (e) {
        (options2?.onError ?? console.error)(e);
      }
    };
    ws.off("message", bufferMessage);
    for (const message of messagesReceivedInStarting) handleMessage(...message);
    ws.on("message", (data, isBinary) => {
      handleMessage(data, isBinary);
    });
    ws.on("close", (code, reason) => {
      try {
        events?.onClose?.(new CloseEvent("close", {
          code,
          reason: reason.toString()
        }), ctx);
      } catch (e) {
        (options2?.onError ?? console.error)(e);
      }
    });
    ws.on("error", (error) => {
      try {
        events?.onError?.(new ErrorEvent("error", { error }), ctx);
      } catch (e) {
        (options2?.onError ?? console.error)(e);
      }
    });
  })();
  return new Response();
});
var createAdaptorServer = (options2) => {
  const fetchCallback = options2.fetch;
  const requestListener = getRequestListener(fetchCallback, {
    hostname: options2.hostname,
    overrideGlobalObjects: options2.overrideGlobalObjects,
    autoCleanupIncoming: options2.autoCleanupIncoming
  });
  const server = (options2.createServer || createServer)(options2.serverOptions || {}, requestListener);
  if (options2.websocket && options2.websocket.server) {
    if (options2.websocket.server.options.noServer !== true) throw new Error("WebSocket server must be created with { noServer: true } option");
    setupWebSocket({
      server,
      fetchCallback,
      wss: options2.websocket.server
    });
  }
  return server;
};
var serve = (options2, listeningListener) => {
  const server = createAdaptorServer(options2);
  server.listen(options2?.port ?? 3e3, options2.hostname, () => {
    const serverInfo = server.address();
    listeningListener && listeningListener(serverInfo);
  });
  return server;
};

// src/runtimes/node/index.ts
import { readFile } from "node:fs/promises";

// src/contract.ts
var PROJECT_RE = /^[a-z][a-z0-9]{0,30}$/;
var ENVIRONMENT_RE = /^[a-z][a-z0-9]{0,30}$/;
var FLAG_RE = /^[a-z][a-z0-9_]{0,62}$/;
var KEY_RE = /^[\x21-\x7E]{1,128}$/;
var TOKEN_RE = /^swt_[A-Za-z0-9_-]{43}$/;
var SERVER_TOKEN_RE = /^sws_[A-Za-z0-9_-]{43}$/;
var LIST_KEY_RE = /^[\x21-\x3F\x41-\x7E]{1,128}$/;
var MAX_LIST_KEYS = 500;
var REVISION_RE = /^(?:[0-9a-f]{40}|local)$/;
var RESERVED_ENVIRONMENTS = ["description", "lifetime", "expires", "type", "variants", "off"];
var MULTIVARIATE_TYPES = ["string", "number", "json"];
var VARIANT_RE = /^[a-z][a-z0-9_]{0,30}$/;
var MIN_VARIANTS = 2;
var MAX_VARIANTS = 20;
var MAX_STRING_VARIANT_LENGTH = 1e3;
var MAX_JSON_VARIANT_BYTES = 4096;
var MAX_VARIANT_BYTES_PER_PROJECT = 256 * 1024;
var SEGMENT_REF_RE = /^@[a-z][a-z0-9_]{0,62}$/;
var EXPIRES_RE = /^\d{4}-\d{2}-\d{2}$/;
var MAX_FLAGS_PER_PROJECT = 200;
var MAX_DESCRIPTION_LENGTH = 300;
var SUPPORTED_SNAPSHOT_VERSIONS = [1, 2, 3];
var FLAGS_PATH = "/v1/flags";
var RULES_PATH = "/v1/rules";
var HEALTH_PATH = "/healthz";
var HEADER_KEY = "X-Switch-Key";
var CACHE_CONTROL_OK = "private, no-cache";
var CACHE_CONTROL_ERROR = "no-store";
var VARY = "Authorization, X-Switch-Key";
var CONTENT_TYPE_JSON = "application/json; charset=utf-8";
var CORS_MAX_AGE_SECONDS = 7200;
var CORS_ALLOW_HEADERS = "authorization, x-switch-key, if-none-match";
var CORS_EXPOSE_HEADERS = "etag";
var ERROR_STATUS = {
  invalid_key: 400,
  unauthorized: 401,
  not_found: 404,
  method_not_allowed: 405,
  internal: 500
};
function tokenSecretName(project, environment) {
  return `SWITCH_TOKEN_${project.toUpperCase()}_${environment.toUpperCase()}`;
}
function serverTokenSecretName(project, environment) {
  return `SWITCH_SERVER_TOKEN_${project.toUpperCase()}_${environment.toUpperCase()}`;
}
var RULES_SCHEMA_VERSION = 1;
var DEFAULT_SNAPSHOT_BRANCH = "switch-snapshot";
var CONFIG_CHANGE_MODES = ["direct", "pull_request"];
var REPOSITORY_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
var INSTANCE_SCHEMA_VERSION = 1;
var PANEL_PREFIX = "/panel/";
var PANEL_ASSETS_PREFIX = "/panel/assets/";
var PANEL_AUTH_PREFIX = "/panel/auth/";
var PANEL_API_PREFIX = "/panel/api/";
var PANEL_LOGIN_PATH = "/panel/auth/login";
var PANEL_CALLBACK_PATH = "/panel/auth/callback";
var PANEL_LOGOUT_PATH = "/panel/auth/logout";
var PANEL_SESSION_PATH = "/panel/api/session";
var PANEL_STATE_PATH = "/panel/api/state";
var PANEL_CHANGES_PATH = "/panel/api/changes";
var PANEL_DEPLOYS_PATH = "/panel/api/deploys";
var PANEL_PULLS_PREFIX = "/panel/api/pulls/";
var PANEL_HEADER = "X-Switch-Panel";
var SESSION_COOKIE = "switch_session";
var OAUTH_COOKIE = "switch_oauth";
var OAUTH_COOKIE_MAX_AGE_SECONDS = 600;
var SECRET_GITHUB_CLIENT_ID = "SWITCH_GITHUB_CLIENT_ID";
var SECRET_GITHUB_CLIENT_SECRET = "SWITCH_GITHUB_CLIENT_SECRET";
var SECRET_SESSION_KEY = "SWITCH_SESSION_KEY";
var MAIN_BRANCH = "main";
var FLAGS_DIR = "flags";
var PR_LABEL = "switch";
var DEPLOY_WORKFLOW = "deploy.yml";
var PANEL_ERROR_STATUS = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  method_not_allowed: 405,
  conflict: 409,
  branch_protected: 409,
  invalid: 422,
  upstream: 502,
  not_configured: 503,
  internal: 500
};

// src/server/http.ts
function isApiPath(path) {
  return path === "/v1" || path.startsWith("/v1/") && path !== RULES_PATH;
}
function withCors(headers, path) {
  if (isApiPath(path)) {
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Headers", CORS_ALLOW_HEADERS);
    headers.set("Access-Control-Expose-Headers", CORS_EXPOSE_HEADERS);
  }
  return headers;
}
function baseHeaders(cacheControl) {
  return new Headers({
    "Content-Type": CONTENT_TYPE_JSON,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff"
  });
}
function errorResponse(code, path, extra) {
  const headers = baseHeaders(CACHE_CONTROL_ERROR);
  for (const [k, v] of Object.entries(extra ?? {})) headers.set(k, v);
  return new Response(JSON.stringify({ error: code }), {
    status: ERROR_STATUS[code],
    headers: withCors(headers, path)
  });
}
function safePath(request) {
  try {
    return new URL(request.url).pathname;
  } catch {
    return "/";
  }
}
function timingSafeEqual(a, b) {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/http-exception.js
var HTTPException = class extends Error {
  res;
  status;
  /**
  * Creates an instance of `HTTPException`.
  * @param status - HTTP status code for the exception. Defaults to 500.
  * @param options - Additional options for the exception.
  */
  constructor(status = 500, options2) {
    super(options2?.message, { cause: options2?.cause });
    this.res = options2?.res;
    this.status = status;
  }
  /**
  * Returns the response object associated with the exception.
  * If a response object is not provided, a new response is created with the error message and status code.
  * @returns The response object.
  */
  getResponse() {
    if (this.res) return new Response(this.res.body, {
      status: this.status,
      headers: this.res.headers
    });
    return new Response(this.message, { status: this.status });
  }
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/request/constants.js
var GET_MATCH_RESULT = /* @__PURE__ */ Symbol();

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/utils/buffer.js
var bufferToFormData = (arrayBuffer, contentType2) => {
  return new Response(arrayBuffer, { headers: { "Content-Type": contentType2.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()) } }).formData();
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/utils/body.js
var MAX_NESTED_OBJECTS = 1e4;
var isRawRequest = (request) => "headers" in request;
var parseBody = async (request, options2 = /* @__PURE__ */ Object.create(null)) => {
  const { all = false, dot = false } = options2;
  const mediaType = (isRawRequest(request) ? request.headers : request.raw.headers).get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (mediaType === "multipart/form-data" || mediaType === "application/x-www-form-urlencoded") return parseFormData(request, {
    all,
    dot
  });
  return {};
};
async function parseFormData(request, options2) {
  if (!isRawRequest(request) && request.bodyCache.formData) return convertFormDataToBodyData(await request.bodyCache.formData, options2);
  const headers = isRawRequest(request) ? request.headers : request.raw.headers;
  const arrayBuffer = await request.arrayBuffer();
  const formDataPromise = bufferToFormData(arrayBuffer, headers.get("Content-Type") || "");
  if (!isRawRequest(request)) request.bodyCache.formData = formDataPromise;
  const formData = await formDataPromise;
  if (formData) return convertFormDataToBodyData(formData, options2);
  return {};
}
function convertFormDataToBodyData(formData, options2) {
  const form = /* @__PURE__ */ Object.create(null);
  const nestingState = { count: 0 };
  formData.forEach((value, key) => {
    if (!(options2.all || key.endsWith("[]"))) form[key] = value;
    else handleParsingAllValues(form, key, value);
  });
  if (options2.dot) Object.entries(form).forEach(([key, value]) => {
    if (key.includes(".")) {
      handleParsingNestedValues(form, key, value, nestingState);
      delete form[key];
    }
  });
  return form;
}
var handleParsingAllValues = (form, key, value) => {
  if (form[key] !== void 0) {
    if (Array.isArray(form[key])) form[key].push(value);
    else form[key] = [form[key], value];
  } else if (!key.endsWith("[]")) form[key] = value;
  else form[key] = [value];
};
var handleParsingNestedValues = (form, key, value, state) => {
  if (/(?:^|\.)(?:__proto__|constructor\.prototype)\./.test(key)) return;
  let nestedForm = form;
  const keys = key.split(".", 34);
  if (keys.length > 33) throwNestingLimitExceeded();
  keys.forEach((key2, index) => {
    if (index === keys.length - 1) nestedForm[key2] = value;
    else {
      if (!nestedForm[key2] || typeof nestedForm[key2] !== "object" || Array.isArray(nestedForm[key2]) || nestedForm[key2] instanceof File) {
        if (state.count++ >= MAX_NESTED_OBJECTS) throwNestingLimitExceeded();
        nestedForm[key2] = /* @__PURE__ */ Object.create(null);
      }
      nestedForm = nestedForm[key2];
    }
  });
};
var throwNestingLimitExceeded = () => {
  throw new Error("Nesting limit exceeded");
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/utils/url.js
var splitPath = (path) => {
  const paths = path.split("/");
  if (paths[0] === "") paths.shift();
  return paths;
};
var splitRoutingPath = (routePath2) => {
  const { groups, path } = extractGroupsFromPath(routePath2);
  const paths = splitPath(path);
  return replaceGroupMarks(paths, groups);
};
var extractGroupsFromPath = (path) => {
  const groups = [];
  path = path.replace(/\{[^}]+\}/g, (match2, index) => {
    const mark = `@${index}`;
    groups.push([mark, match2]);
    return mark;
  });
  return {
    groups,
    path
  };
};
var replaceGroupMarks = (paths, groups) => {
  for (let i = groups.length - 1; i >= 0; i--) {
    const [mark] = groups[i];
    for (let j = paths.length - 1; j >= 0; j--) if (paths[j].includes(mark)) {
      paths[j] = paths[j].replace(mark, groups[i][1]);
      break;
    }
  }
  return paths;
};
var patternCache = {};
var getPattern = (label, next) => {
  if (label === "*") return "*";
  const match2 = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
  if (match2) {
    const cacheKey2 = `${label}#${next}`;
    if (!patternCache[cacheKey2]) {
      if (match2[2]) patternCache[cacheKey2] = next && next[0] !== ":" && next[0] !== "*" ? [
        cacheKey2,
        match2[1],
        new RegExp(`^(?:${match2[2]})(?=/${next})`)
      ] : [
        label,
        match2[1],
        new RegExp(`^(?:${match2[2]})$`)
      ];
      else patternCache[cacheKey2] = [
        label,
        match2[1],
        true
      ];
    }
    return patternCache[cacheKey2];
  }
  return null;
};
var tryDecode = (str2, decoder2) => {
  try {
    return decoder2(str2);
  } catch {
    return str2.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match2) => {
      try {
        return decoder2(match2);
      } catch {
        return match2;
      }
    });
  }
};
var decodeURIWithPreservedPercent = (value) => decodeURI(value.includes("%25") ? value.replace(/%25/g, "%2525") : value);
var getPath = (request) => {
  const url = request.url;
  const start = url.charCodeAt(0) === 47 ? 0 : url.indexOf("/", url.indexOf(":") + 4);
  let i = start;
  for (; i < url.length; i++) {
    const charCode = url.charCodeAt(i);
    if (charCode === 37) {
      const queryIndex = url.indexOf("?", i);
      const hashIndex = url.indexOf("#", i);
      const end = queryIndex === -1 ? hashIndex === -1 ? void 0 : hashIndex : hashIndex === -1 ? queryIndex : Math.min(queryIndex, hashIndex);
      const path = url.slice(start, end);
      const decoded = tryDecode(path, decodeURIWithPreservedPercent);
      if (/%(?![0-9A-Fa-f]{2})/.test(path)) {
        const rewritten = new URL("http://localhost");
        rewritten.pathname = decoded.replace(/[\\\t\n\r]/g, encodeURIComponent);
        if (tryDecode(rewritten.pathname, decodeURIWithPreservedPercent) !== decoded) return tryDecode(path.replace(/%(?![0-9A-Fa-f]{2})/g, "%25"), decodeURIWithPreservedPercent);
      }
      return decoded;
    } else if (charCode === 63 || charCode === 35) break;
  }
  return url.slice(start, i);
};
var getPathNoStrict = (request) => {
  const result = getPath(request);
  return result.length > 1 && result.at(-1) === "/" ? result.slice(0, -1) : result;
};
var mergePath = (base, sub, ...rest) => {
  if (rest.length) sub = mergePath(sub, ...rest);
  return `${base?.[0] === "/" ? "" : "/"}${base}${sub === "/" ? "" : `${base?.at(-1) === "/" ? "" : "/"}${sub?.[0] === "/" ? sub.slice(1) : sub}`}`;
};
var checkOptionalParameter = (path) => {
  if (path.charCodeAt(path.length - 1) !== 63 || !path.includes(":")) return null;
  const segments = path.split("/");
  const results = [];
  let basePath = "";
  segments.forEach((segment) => {
    if (segment !== "" && !/\:/.test(segment)) basePath += "/" + segment;
    else if (/\:/.test(segment)) {
      if (segment.charCodeAt(segment.length - 1) === 63) {
        if (results.length === 0 && basePath === "") results.push("/");
        else results.push(basePath);
        const optionalSegment = segment.slice(0, -1);
        basePath += "/" + optionalSegment;
        results.push(basePath);
      } else basePath += "/" + segment;
    }
  });
  return results.filter((v, i, a) => a.indexOf(v) === i);
};
var tryDecodeURIComponent = (str2) => str2.indexOf("%") !== -1 ? tryDecode(str2, decodeURIComponent_) : str2;
var _decodeURI = (value) => {
  if (value.indexOf("+") !== -1) value = value.replace(/\+/g, " ");
  return tryDecodeURIComponent(value);
};
var _getQueryParam = (url, key, multiple) => {
  const hashIndex = url.indexOf("#", 8);
  if (hashIndex !== -1) url = url.slice(0, hashIndex);
  let encoded;
  if (!multiple && key && !/[%+&=]/.test(key)) {
    const queryIndex = url.indexOf("?", 8);
    let keyIndex2 = queryIndex;
    if (keyIndex2 === -1) return;
    if (!url.startsWith(key, keyIndex2 + 1)) keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    while (keyIndex2 !== -1) {
      const trailingKeyCode = url.charCodeAt(keyIndex2 + key.length + 1);
      if (trailingKeyCode === 61 || trailingKeyCode === 38 || isNaN(trailingKeyCode)) {
        if (keyIndex2 > queryIndex && /(?:^|&)[^=&]*[%+]/.test(url.slice(queryIndex + 1, keyIndex2))) break;
        if (trailingKeyCode === 61) {
          const valueIndex = keyIndex2 + key.length + 2;
          const endIndex = url.indexOf("&", valueIndex);
          return _decodeURI(url.slice(valueIndex, endIndex === -1 ? void 0 : endIndex));
        }
        return "";
      }
      keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    }
    encoded = /[%+]/.test(url);
    if (!encoded) return;
  }
  const results = /* @__PURE__ */ Object.create(null);
  encoded ??= /[%+]/.test(url);
  let keyIndex = url.indexOf("?", 8);
  while (keyIndex !== -1) {
    const nextKeyIndex = url.indexOf("&", keyIndex + 1);
    let valueIndex = url.indexOf("=", keyIndex);
    if (valueIndex > nextKeyIndex && nextKeyIndex !== -1) valueIndex = -1;
    let name = url.slice(keyIndex + 1, valueIndex === -1 ? nextKeyIndex === -1 ? void 0 : nextKeyIndex : valueIndex);
    if (encoded) name = _decodeURI(name);
    keyIndex = nextKeyIndex;
    if (name === "") continue;
    let value;
    if (valueIndex === -1) value = "";
    else {
      value = url.slice(valueIndex + 1, nextKeyIndex === -1 ? void 0 : nextKeyIndex);
      if (encoded) value = _decodeURI(value);
    }
    if (multiple) {
      if (!(results[name] && Array.isArray(results[name]))) results[name] = [];
      results[name].push(value);
    } else results[name] ??= value;
  }
  return key ? results[key] : results;
};
var getQueryParam = _getQueryParam;
var getQueryParams = (url, key) => {
  return _getQueryParam(url, key, true);
};
var decodeURIComponent_ = decodeURIComponent;

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/request.js
var HonoRequest = class {
  /**
  * `.raw` can get the raw Request object.
  *
  * @see {@link https://hono.dev/docs/api/request#raw}
  *
  * @example
  * ```ts
  * // For Cloudflare Workers
  * app.post('/', async (c) => {
  *   const metadata = c.req.raw.cf?.hostMetadata?
  *   ...
  * })
  * ```
  */
  raw;
  #validatedData;
  #matchResult;
  routeIndex = 0;
  /**
  * `.path` can get the pathname of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#path}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const pathname = c.req.path // `/about/me`
  * })
  * ```
  */
  path;
  bodyCache = {};
  constructor(request, path = "/", matchResult = [[]]) {
    this.raw = request;
    this.path = path;
    this.#matchResult = matchResult;
  }
  param(key) {
    return key ? this.#getDecodedParam(key) : this.#getAllDecodedParams();
  }
  #getDecodedParam(key) {
    const paramKey = this.#matchResult[0][this.routeIndex]?.[1][key];
    const param = this.#getParamValue(paramKey);
    return param && tryDecodeURIComponent(param);
  }
  #getAllDecodedParams() {
    const decoded = {};
    const keys = Object.keys(this.#matchResult[0][this.routeIndex]?.[1] ?? {});
    for (const key of keys) {
      const value = this.#getParamValue(this.#matchResult[0][this.routeIndex][1][key]);
      if (value !== void 0) decoded[key] = tryDecodeURIComponent(value);
    }
    return decoded;
  }
  #getParamValue(paramKey) {
    return this.#matchResult[1] ? this.#matchResult[1][paramKey] : paramKey;
  }
  query(key) {
    return getQueryParam(this.url, key);
  }
  queries(key) {
    return getQueryParams(this.url, key);
  }
  header(name) {
    if (name) return this.raw.headers.get(name) ?? void 0;
    const headerData = /* @__PURE__ */ Object.create(null);
    this.raw.headers.forEach((value, key) => {
      headerData[key] = value;
    });
    return headerData;
  }
  async parseBody(options2) {
    return parseBody(this, options2);
  }
  #cachedBody = (key) => {
    const { bodyCache, raw: raw2 } = this;
    const cachedBody = bodyCache[key];
    if (cachedBody) return cachedBody;
    for (const anyCachedKey in bodyCache) return bodyCache[anyCachedKey].then((body) => {
      if (anyCachedKey === "json") body = JSON.stringify(body);
      const contentType2 = anyCachedKey === "formData" ? void 0 : raw2.headers.get("content-type");
      return new Response(body, { headers: contentType2 ? { "Content-Type": contentType2 } : void 0 })[key]();
    });
    return bodyCache[key] = raw2[key]();
  };
  /**
  * `.json()` can parse Request body of type `application/json`
  *
  * @see {@link https://hono.dev/docs/api/request#json}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.json()
  * })
  * ```
  */
  json() {
    return this.#cachedBody("text").then((text) => JSON.parse(text));
  }
  /**
  * `.text()` can parse Request body of type `text/plain`
  *
  * @see {@link https://hono.dev/docs/api/request#text}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.text()
  * })
  * ```
  */
  text() {
    return this.#cachedBody("text");
  }
  /**
  * `.arrayBuffer()` parse Request body as an `ArrayBuffer`
  *
  * @see {@link https://hono.dev/docs/api/request#arraybuffer}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.arrayBuffer()
  * })
  * ```
  */
  arrayBuffer() {
    return this.#cachedBody("arrayBuffer");
  }
  /**
  * `.bytes()` parses the request body as a `Uint8Array`.
  *
  * @see {@link https://hono.dev/docs/api/request#bytes}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.bytes()
  * })
  * ```
  */
  bytes() {
    return this.#cachedBody("arrayBuffer").then((buffer) => new Uint8Array(buffer));
  }
  /**
  * Parses the request body as a `Blob`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.blob();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#blob
  */
  blob() {
    return this.#cachedBody("blob");
  }
  /**
  * Parses the request body as `FormData`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.formData();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#formdata
  */
  formData() {
    return this.#cachedBody("formData");
  }
  /**
  * Adds validated data to the request.
  *
  * @param target - The target of the validation.
  * @param data - The validated data to add.
  */
  addValidatedData(target, data) {
    (this.#validatedData ??= {})[target] = data;
  }
  valid(target) {
    return this.#validatedData?.[target];
  }
  /**
  * `.url` can get the request url strings.
  *
  * @see {@link https://hono.dev/docs/api/request#url}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const url = c.req.url // `http://localhost:8787/about/me`
  *   ...
  * })
  * ```
  */
  get url() {
    return this.raw.url;
  }
  /**
  * `.method` can get the method name of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#method}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const method = c.req.method // `GET`
  * })
  * ```
  */
  get method() {
    return this.raw.method;
  }
  get [GET_MATCH_RESULT]() {
    return this.#matchResult;
  }
  /**
  * `.matchedRoutes` can return a matched route in the handler
  *
  * @deprecated
  *
  * Use matchedRoutes helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#matchedroutes}
  *
  * @example
  * ```ts
  * app.use('*', async function logger(c, next) {
  *   await next()
  *   c.req.matchedRoutes.forEach(({ handler, method, path }, i) => {
  *     const name = handler.name || (handler.length < 2 ? '[handler]' : '[middleware]')
  *     console.log(
  *       method,
  *       ' ',
  *       path,
  *       ' '.repeat(Math.max(10 - path.length, 0)),
  *       name,
  *       i === c.req.routeIndex ? '<- respond from here' : ''
  *     )
  *   })
  * })
  * ```
  */
  get matchedRoutes() {
    return this.#matchResult[0].map(([[, route]]) => route);
  }
  /**
  * `.routePath` can retrieve the path registered within the handler
  *
  * @deprecated
  *
  * Use routePath helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#routepath}
  *
  * @example
  * ```ts
  * app.get('/posts/:id', (c) => {
  *   return c.json({ path: c.req.routePath })
  * })
  * ```
  */
  get routePath() {
    return this.#matchResult[0].map(([[, route]]) => route)[this.routeIndex].path;
  }
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/utils/html.js
var HtmlEscapedCallbackPhase = {
  Stringify: 1,
  BeforeStream: 2,
  Stream: 3
};
var raw = (value, callbacks) => {
  const escapedString = new String(value);
  escapedString.isEscaped = true;
  escapedString.callbacks = callbacks;
  return escapedString;
};
var resolveCallback = async (str2, phase, preserveCallbacks, context, buffer) => {
  if (typeof str2 === "object" && !(str2 instanceof String)) {
    if (!(str2 instanceof Promise)) str2 = str2.toString();
    if (str2 instanceof Promise) str2 = await str2;
  }
  const callbacks = str2.callbacks;
  if (!callbacks?.length) return Promise.resolve(str2);
  if (buffer) buffer[0] += str2;
  else buffer = [str2];
  const resStr = Promise.all(callbacks.map((c) => c({
    phase,
    buffer,
    context
  }))).then((res) => Promise.all(res.filter(Boolean).map((str3) => resolveCallback(str3, phase, false, context, buffer))).then(() => buffer[0]));
  if (preserveCallbacks) return raw(await resStr, callbacks);
  else return resStr;
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/context.js
var TEXT_PLAIN = "text/plain; charset=UTF-8";
var setDefaultContentType = (contentType2, headers) => {
  return {
    "Content-Type": contentType2,
    ...headers
  };
};
var createResponseInstance = (body, init) => new Response(body, init);
var Context = class {
  #rawRequest;
  #req;
  /**
  * `.env` can get bindings (environment variables, secrets, KV namespaces, D1 database, R2 bucket etc.) in Cloudflare Workers.
  *
  * @see {@link https://hono.dev/docs/api/context#env}
  *
  * @example
  * ```ts
  * // Environment object for Cloudflare Workers
  * app.get('*', async c => {
  *   const counter = c.env.COUNTER
  * })
  * ```
  */
  env = {};
  #var;
  finalized = false;
  /**
  * `.error` can get the error object from the middleware if the Handler throws an error.
  *
  * @see {@link https://hono.dev/docs/api/context#error}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   await next()
  *   if (c.error) {
  *     // do something...
  *   }
  * })
  * ```
  */
  error;
  #status;
  #executionCtx;
  #res;
  #layout;
  #renderer;
  #notFoundHandler;
  #preparedHeaders;
  #matchResult;
  #path;
  /**
  * Creates an instance of the Context class.
  *
  * @param req - The Request object.
  * @param options - Optional configuration options for the context.
  */
  constructor(req, options2) {
    this.#rawRequest = req;
    if (options2) {
      this.#executionCtx = options2.executionCtx;
      this.env = options2.env;
      this.#notFoundHandler = options2.notFoundHandler;
      this.#path = options2.path;
      this.#matchResult = options2.matchResult;
    }
  }
  /**
  * `.req` is the instance of {@link HonoRequest}.
  */
  get req() {
    this.#req ??= new HonoRequest(this.#rawRequest, this.#path, this.#matchResult);
    return this.#req;
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#event}
  * The FetchEvent associated with the current request.
  *
  * @throws Will throw an error if the context does not have a FetchEvent.
  */
  get event() {
    if (this.#executionCtx && "respondWith" in this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no FetchEvent");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#executionctx}
  * The ExecutionContext associated with the current request.
  *
  * @throws Will throw an error if the context does not have an ExecutionContext.
  */
  get executionCtx() {
    if (this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no ExecutionContext");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#res}
  * The Response object for the current request.
  */
  get res() {
    return this.#res ||= createResponseInstance(null, { headers: this.#preparedHeaders ??= new Headers() });
  }
  /**
  * Sets the Response object for the current request.
  *
  * @param _res - The Response object to set.
  */
  set res(_res) {
    if (this.#res && _res) {
      _res = createResponseInstance(_res.body, _res);
      for (const [k, v] of this.#res.headers.entries()) {
        if (k === "content-type") continue;
        if (k === "set-cookie") {
          const cookies = this.#res.headers.getSetCookie();
          _res.headers.delete("set-cookie");
          for (const cookie of cookies) _res.headers.append("set-cookie", cookie);
        } else _res.headers.set(k, v);
      }
    }
    this.#res = _res;
    this.finalized = true;
  }
  /**
  * `.render()` can create a response within a layout.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   return c.render('Hello!')
  * })
  * ```
  */
  render = (...args) => {
    this.#renderer ??= (content) => this.html(content);
    return this.#renderer(...args);
  };
  /**
  * Sets the layout for the response.
  *
  * @param layout - The layout to set.
  * @returns The layout function.
  */
  setLayout = (layout) => this.#layout = layout;
  /**
  * Gets the current layout for the response.
  *
  * @returns The current layout function.
  */
  getLayout = () => this.#layout;
  /**
  * `.setRenderer()` can set the layout in the custom middleware.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```tsx
  * app.use('*', async (c, next) => {
  *   c.setRenderer((content) => {
  *     return c.html(
  *       <html>
  *         <body>
  *           <p>{content}</p>
  *         </body>
  *       </html>
  *     )
  *   })
  *   await next()
  * })
  * ```
  */
  setRenderer = (renderer) => {
    this.#renderer = renderer;
  };
  /**
  * `.header()` can set headers.
  *
  * @see {@link https://hono.dev/docs/api/context#header}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *
  *   // Append multiple headers using the append option (e.g. Vary)
  *   c.header('Vary', 'Accept-Encoding', { append: true })
  *   c.header('Vary', 'User-Agent', { append: true })
  *
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  header = (name, value, options2) => {
    if (this.finalized && !this.#res.bodyUsed) this.#res = createResponseInstance(this.#res.body, this.#res);
    const headers = this.#res ? this.#res.headers : this.#preparedHeaders ??= new Headers();
    if (value === void 0) headers.delete(name);
    else if (options2?.append) headers.append(name, value);
    else headers.set(name, value);
  };
  status = (status) => {
    this.#status = status;
  };
  /**
  * `.set()` can set the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   c.set('message', 'Hono is hot!!')
  *   await next()
  * })
  * ```
  */
  set = (key, value) => {
    this.#var ??= /* @__PURE__ */ new Map();
    this.#var.set(key, value);
  };
  /**
  * `.get()` can use the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   const message = c.get('message')
  *   return c.text(`The message is "${message}"`)
  * })
  * ```
  */
  get = (key) => {
    return this.#var ? this.#var.get(key) : void 0;
  };
  /**
  * `.var` can access the value of a variable.
  *
  * @see {@link https://hono.dev/docs/api/context#var}
  *
  * @example
  * ```ts
  * const result = c.var.client.oneMethod()
  * ```
  */
  get var() {
    if (!this.#var) return {};
    return Object.fromEntries(this.#var);
  }
  #newResponse(data, arg, headers) {
    let responseHeaders = this.#res ? new Headers(this.#res.headers) : this.#preparedHeaders;
    if (typeof arg === "object" && arg.headers) {
      responseHeaders ??= new Headers();
      for (const [key, value] of new Headers(arg.headers)) if (key === "set-cookie") responseHeaders.append(key, value);
      else responseHeaders.set(key, value);
    }
    if (headers) {
      if (!responseHeaders) {
        let count = 0;
        for (const k in headers) if (++count > 1 || typeof headers[k] !== "string") {
          responseHeaders = new Headers();
          break;
        }
      }
      if (responseHeaders) for (const k in headers) {
        const v = headers[k];
        if (typeof v === "string") responseHeaders.set(k, v);
        else {
          responseHeaders.delete(k);
          for (const v2 of v) responseHeaders.append(k, v2);
        }
      }
    }
    const status = typeof arg === "number" ? arg : arg?.status ?? this.#status;
    return createResponseInstance(data, {
      status,
      headers: responseHeaders ?? headers
    });
  }
  newResponse = (...args) => this.#newResponse(...args);
  /**
  * `.body()` can return the HTTP response.
  * You can set headers with `.header()` and set HTTP status code with `.status`.
  * This can also be set in `.text()`, `.json()` and so on.
  *
  * @see {@link https://hono.dev/docs/api/context#body}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *   // Set HTTP status code
  *   c.status(201)
  *
  *   // Return the response body
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  body = (data, arg, headers) => this.#newResponse(data, arg, headers);
  /**
  * `.text()` can render text as `Content-Type:text/plain`.
  *
  * @see {@link https://hono.dev/docs/api/context#text}
  *
  * @example
  * ```ts
  * app.get('/say', (c) => {
  *   return c.text('Hello!')
  * })
  * ```
  */
  text = (text, arg, headers) => {
    return !this.#preparedHeaders && !this.#status && !arg && !headers && !this.finalized ? new Response(text) : this.#newResponse(text, arg, setDefaultContentType(TEXT_PLAIN, headers));
  };
  /**
  * `.json()` can render JSON as `Content-Type:application/json`.
  *
  * @see {@link https://hono.dev/docs/api/context#json}
  *
  * @example
  * ```ts
  * app.get('/api', (c) => {
  *   return c.json({ message: 'Hello!' })
  * })
  * ```
  */
  json = (object, arg, headers) => {
    return this.#newResponse(JSON.stringify(object), arg, setDefaultContentType("application/json", headers));
  };
  html = (html, arg, headers) => {
    const res = (html2) => this.#newResponse(html2, arg, setDefaultContentType("text/html; charset=UTF-8", headers));
    return typeof html === "object" ? resolveCallback(html, HtmlEscapedCallbackPhase.Stringify, false, {}).then(res) : res(html);
  };
  /**
  * `.redirect()` can Redirect, default status code is 302.
  *
  * @see {@link https://hono.dev/docs/api/context#redirect}
  *
  * @example
  * ```ts
  * app.get('/redirect', (c) => {
  *   return c.redirect('/')
  * })
  * app.get('/redirect-permanently', (c) => {
  *   return c.redirect('/', 301)
  * })
  * ```
  */
  redirect = (location, status) => {
    const locationString = String(location);
    this.header("Location", !/[^\x00-\xFF]/.test(locationString) ? locationString : encodeURI(locationString));
    return this.newResponse(null, status ?? 302);
  };
  /**
  * `.notFound()` can return the Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/context#notfound}
  *
  * @example
  * ```ts
  * app.get('/notfound', (c) => {
  *   return c.notFound()
  * })
  * ```
  */
  notFound = () => {
    this.#notFoundHandler ??= () => createResponseInstance();
    return this.#notFoundHandler(this);
  };
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/compose.js
var compose = (middleware, onError, onNotFound) => {
  return (context, next) => {
    let index = -1;
    return dispatch(0);
    async function dispatch(i) {
      if (i <= index) throw new Error("next() called multiple times");
      index = i;
      let res;
      let isError = false;
      let handler;
      if (middleware[i]) {
        handler = middleware[i][0][0];
        context.req.routeIndex = i;
      } else handler = i === middleware.length && next || void 0;
      if (handler) try {
        res = await handler(context, () => dispatch(i + 1));
      } catch (err) {
        if (err instanceof Error && onError) {
          context.error = err;
          res = await onError(err, context);
          isError = true;
        } else throw err;
      }
      else if (context.finalized === false && onNotFound) res = await onNotFound(context);
      if (res && (context.finalized === false || isError)) context.res = res;
      return context;
    }
  };
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/helper/route/index.js
var matchedRoutes = (c) => c.req[GET_MATCH_RESULT][0].map(([[, route]]) => route);
var routePath = (c, index) => matchedRoutes(c).at(index ?? c.req.routeIndex)?.path ?? "";

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/router.js
var METHODS = [
  "get",
  "post",
  "put",
  "delete",
  "options",
  "patch",
  "query"
];
var MESSAGE_MATCHER_IS_ALREADY_BUILT = "Can not add a route since the matcher is already built.";
var UnsupportedPathError = class extends Error {
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/utils/constants.js
var COMPOSED_HANDLER = "__COMPOSED_HANDLER";

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/utils/mount.js
var countTrailingSlashes = (path) => {
  let index = path.length;
  while (index > 0 && path.charCodeAt(index - 1) === 47) index--;
  return path.length - index;
};
var getPathPrefixLength = (c, pathPrefix, routePath2) => {
  if (!/[:*]/.test(pathPrefix)) return pathPrefix.length;
  const path = c.req.path;
  const matchResult = c.req[GET_MATCH_RESULT];
  const paramNames = /* @__PURE__ */ new Set();
  let length = 0;
  for (const part of splitRoutingPath(pathPrefix)) {
    if (part[0] === ":" && part.endsWith("}?")) throw new Error(`mount(): Optional regular expression parameters are not supported in "${routePath2}".`);
    const pattern = getPattern(part);
    if (pattern && pattern !== "*") {
      const name = pattern[1];
      if (paramNames.has(name)) throw new Error(`mount(): Duplicate path parameter "${name}" in "${routePath2}".`);
      paramNames.add(name);
    }
    if (pattern && pattern !== "*" && pattern[2] !== true) {
      const value = matchResult.length === 2 ? matchResult[1][matchResult[0][c.req.routeIndex][1][pattern[1]]] : matchResult[0][c.req.routeIndex][1][pattern[1]];
      length += value.length + 1;
    } else if (pattern || part.endsWith("*")) {
      const end = path.indexOf("/", length + 1);
      length = end === -1 ? path.length : end;
    } else length += part.length + 1;
  }
  return length;
};
var createMountedRequest = (c, pathPrefix, routePath2) => {
  if (/[^/]\*$/.test(routePath2)) throw new Error(`mount(): Wildcard must follow "/" in "${routePath2}".`);
  const prefixLength = getPathPrefixLength(c, pathPrefix, routePath2);
  const path = c.req.path.slice(prefixLength) || "/";
  if (prefixLength > c.req.path.length || path[0] !== "/" || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(path)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawUrl = c.req.raw.url;
  if (/^[^/?#]*\/\/[^/?#\\]*[?#\\]/.test(rawUrl)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawPathEnd = rawUrl.search(/[?#]/);
  const rawTrailingSlashes = countTrailingSlashes(rawPathEnd === -1 ? rawUrl : rawUrl.slice(0, rawPathEnd));
  if (rawTrailingSlashes > 1 && countTrailingSlashes(c.req.path) === rawTrailingSlashes - 1) throw new HTTPException(400, { message: "Invalid mounted path" });
  const url = new URL(rawUrl);
  url.pathname = path.replace(/[\\\t\n\r]/g, encodeURIComponent);
  if (path.includes("%")) {
    let decoded;
    try {
      decoded = decodeURI(path);
    } catch {
    }
    if (decoded === void 0) {
      if (tryDecode(url.pathname, (value) => decodeURI(value.replace(/%25/g, "%2525"))) !== path) throw new HTTPException(400, { message: "Invalid mounted path" });
    }
  }
  return new Request(url, c.req.raw);
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/hono-base.js
var notFoundHandler = (c) => {
  return c.text("404 Not Found", 404);
};
var errorHandler = (err, c) => {
  if ("getResponse" in err) {
    const res = err.getResponse();
    return c.newResponse(res.body, res);
  }
  console.error(err);
  return c.text("Internal Server Error", 500);
};
var Hono = class Hono2 {
  get;
  post;
  put;
  delete;
  options;
  patch;
  query;
  all;
  on;
  use;
  router;
  getPath;
  _basePath = "/";
  #path = "/";
  routes = [];
  constructor(options2 = {}) {
    [...METHODS, "all"].forEach((method) => {
      this[method] = (args1, ...args) => {
        const methodName = method.toUpperCase();
        if (typeof args1 === "string") this.#path = args1;
        else this.#addRoute(methodName, this.#path, args1);
        args.forEach((handler) => {
          this.#addRoute(methodName, this.#path, handler);
        });
        return this;
      };
    });
    this.on = (method, path, ...handlers) => {
      for (const p of [path].flat()) {
        this.#path = p;
        for (const m of [method].flat()) {
          const methodName = m.toUpperCase();
          for (const handler of handlers) this.#addRoute(methodName, this.#path, handler);
        }
      }
      return this;
    };
    this.use = (arg1, ...handlers) => {
      if (typeof arg1 === "string") this.#path = arg1;
      else {
        this.#path = "*";
        handlers.unshift(arg1);
      }
      handlers.forEach((handler) => {
        this.#addRoute("ALL", this.#path, handler);
      });
      return this;
    };
    const { strict, ...optionsWithoutStrict } = options2;
    Object.assign(this, optionsWithoutStrict);
    this.getPath = strict ?? true ? options2.getPath ?? getPath : getPathNoStrict;
  }
  #clone() {
    const clone = new Hono2({
      router: this.router,
      getPath: this.getPath
    });
    clone.errorHandler = this.errorHandler;
    clone.#notFoundHandler = this.#notFoundHandler;
    clone.routes = this.routes;
    return clone;
  }
  #notFoundHandler = notFoundHandler;
  errorHandler = errorHandler;
  /**
  * `.route()` allows grouping other Hono instance in routes.
  *
  * @see {@link https://hono.dev/docs/api/routing#grouping}
  *
  * @param {string} path - base Path
  * @param {Hono} app - other Hono instance
  * @returns {Hono} routed Hono instance
  *
  * @example
  * ```ts
  * const app = new Hono()
  * const app2 = new Hono()
  *
  * app2.get("/user", (c) => c.text("user"))
  * app.route("/api", app2) // GET /api/user
  * ```
  */
  route(path, app) {
    const subApp = this.basePath(path);
    app.routes.map((r) => {
      let handler;
      if (app.errorHandler === errorHandler) handler = r.handler;
      else {
        handler = async (c, next) => (await compose([], app.errorHandler)(c, () => r.handler(c, next))).res;
        handler[COMPOSED_HANDLER] = r.handler;
      }
      subApp.#addRoute(r.method, r.path, handler, r.basePath);
    });
    return this;
  }
  /**
  * `.basePath()` allows base paths to be specified.
  *
  * @see {@link https://hono.dev/docs/api/routing#base-path}
  *
  * @param {string} path - base Path
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * const api = new Hono().basePath('/api')
  * ```
  */
  basePath(path) {
    const subApp = this.#clone();
    subApp._basePath = mergePath(this._basePath, path);
    return subApp;
  }
  /**
  * `.onError()` handles an error and returns a customized Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#error-handling}
  *
  * @param {ErrorHandler} handler - request Handler for error
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.onError((err, c) => {
  *   console.error(`${err}`)
  *   return c.text('Custom Error Message', 500)
  * })
  * ```
  */
  onError = (handler) => {
    this.errorHandler = handler;
    return this;
  };
  /**
  * `.notFound()` allows you to customize a Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#not-found}
  *
  * @param {NotFoundHandler} handler - request handler for not-found
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.notFound((c) => {
  *   return c.text('Custom 404 Message', 404)
  * })
  * ```
  */
  notFound = (handler) => {
    this.#notFoundHandler = handler;
    return this;
  };
  /**
  * `.mount()` allows you to mount applications built with other frameworks into your Hono application.
  *
  * @deprecated Use `mount()` from `hono/mount` instead. `.mount()` will be removed in v5.
  *
  * @see {@link https://hono.dev/docs/api/hono#mount}
  *
  * @param {string} path - base Path
  * @param {Function} applicationHandler - other Request Handler
  * @param {MountOptions} [options] - options of `.mount()`
  * @returns {Hono} mounted Hono instance
  * @throws {Error} If automatic request rewriting encounters duplicate path parameter names or an optional regular expression parameter.
  * @throws {HTTPException} With status 400 if automatic request rewriting cannot safely preserve the routed path.
  *
  * @example
  * ```ts
  * import { Router as IttyRouter } from 'itty-router'
  * import { Hono } from 'hono'
  * // Create itty-router application
  * const ittyRouter = IttyRouter()
  * // GET /itty-router/hello
  * ittyRouter.get('/hello', () => new Response('Hello from itty-router'))
  *
  * const app = new Hono()
  * app.mount('/itty-router', ittyRouter.handle)
  * ```
  *
  * @example
  * ```ts
  * const app = new Hono()
  * // Send the request to another application without modification.
  * app.mount('/app', anotherApp, {
  *   replaceRequest: (req) => req,
  * })
  * ```
  */
  mount(path, applicationHandler, options2) {
    let replaceRequest;
    let optionHandler;
    if (options2) {
      if (typeof options2 === "function") optionHandler = options2;
      else {
        optionHandler = options2.optionHandler;
        if (options2.replaceRequest === false) replaceRequest = (request) => request;
        else replaceRequest = options2.replaceRequest;
      }
    }
    const getOptions = optionHandler ? (c) => {
      const options3 = optionHandler(c);
      return Array.isArray(options3) ? options3 : [options3];
    } : (c) => {
      let executionContext = void 0;
      try {
        executionContext = c.executionCtx;
      } catch {
      }
      return [c.env, executionContext];
    };
    const defaultReplaceRequest = (c) => {
      const mountedRoutePath = routePath(c);
      return createMountedRequest(c, mountedRoutePath.replace(/\/?\*$/, ""), mountedRoutePath);
    };
    const handler = async (c, next) => {
      const res = await applicationHandler(replaceRequest ? replaceRequest(c.req.raw) : defaultReplaceRequest(c), ...getOptions(c));
      if (res) return res;
      await next();
    };
    this.#addRoute("ALL", mergePath(path, "*"), handler);
    return this;
  }
  #addRoute(method, path, handler, baseRoutePath) {
    path = mergePath(this._basePath, path);
    const r = {
      basePath: baseRoutePath !== void 0 ? mergePath(this._basePath, baseRoutePath) : this._basePath,
      path,
      method,
      handler
    };
    this.router.add(method, path, [handler, r]);
    this.routes.push(r);
  }
  #handleError(err, c) {
    if (err instanceof Error) return this.errorHandler(err, c);
    throw err;
  }
  #dispatch(request, executionCtx, env, method) {
    if (method === "HEAD") return (async () => new Response(null, await this.#dispatch(request, executionCtx, env, "GET")))();
    const path = this.getPath(request, { env });
    const matchResult = this.router.match(method, path);
    const c = new Context(request, {
      path,
      matchResult,
      env,
      executionCtx,
      notFoundHandler: this.#notFoundHandler
    });
    if (matchResult[0].length === 1) {
      let res;
      try {
        res = matchResult[0][0][0][0](c, async () => {
          c.res = await this.#notFoundHandler(c);
        });
      } catch (err) {
        return this.#handleError(err, c);
      }
      return res instanceof Promise ? res.then((resolved) => resolved || (c.finalized ? c.res : this.#notFoundHandler(c))).catch((err) => this.#handleError(err, c)) : res ?? this.#notFoundHandler(c);
    }
    const composed = compose(matchResult[0], this.errorHandler, this.#notFoundHandler);
    return (async () => {
      try {
        const context = await composed(c);
        if (!context.finalized) throw new Error("Context is not finalized. Did you forget to return a Response object or `await next()`?");
        return context.res;
      } catch (err) {
        return this.#handleError(err, c);
      }
    })();
  }
  /**
  * `.fetch()` will be entry point of your app.
  *
  * @see {@link https://hono.dev/docs/api/hono#fetch}
  *
  * @param {Request} request - request Object of request
  * @param {Env} env - env Object
  * @param {ExecutionContext} executionCtx - context of execution
  * @returns {Response | Promise<Response>} response of request
  *
  */
  fetch = (request, ...rest) => {
    return this.#dispatch(request, rest[1], rest[0], request.method);
  };
  /**
  * `.request()` is a useful method for testing.
  * You can pass a URL or pathname to send a GET request.
  * app will return a Response object.
  * ```ts
  * test('GET /hello is ok', async () => {
  *   const res = await app.request('/hello')
  *   expect(res.status).toBe(200)
  * })
  * ```
  * @see https://hono.dev/docs/api/hono#request
  */
  request = (input, requestInit, Env, executionCtx) => {
    if (input instanceof Request) return this.fetch(requestInit ? new Request(input, requestInit) : input, Env, executionCtx);
    input = input.toString();
    return this.fetch(new Request(/^https?:\/\//.test(input) ? input : `http://localhost${mergePath("/", input)}`, requestInit), Env, executionCtx);
  };
  /**
  * `.fire()` automatically adds a global fetch event listener.
  * This can be useful for environments that adhere to the Service Worker API, such as non-ES module Cloudflare Workers.
  * @deprecated
  * Use `fire` from `hono/service-worker` instead.
  * ```ts
  * import { Hono } from 'hono'
  * import { fire } from 'hono/service-worker'
  *
  * const app = new Hono()
  * // ...
  * fire(app)
  * ```
  * @see https://hono.dev/docs/api/hono#fire
  * @see https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
  * @see https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/
  */
  fire = () => {
    addEventListener("fetch", (event) => {
      event.respondWith(this.#dispatch(event.request, event, void 0, event.request.method));
    });
  };
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/router/utils.js
var createNullObject = () => /* @__PURE__ */ Object.create(null);

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/router/reg-exp-router/matcher.js
var emptyParam = [];
function match(method, path) {
  const matchers = this.buildAllMatchers();
  const match2 = ((method2, path2) => {
    const matcher = matchers[method2] || matchers["ALL"];
    const staticMatch = matcher[2][path2];
    if (staticMatch) return staticMatch;
    const match3 = path2.match(matcher[0]);
    if (!match3) return [[], emptyParam];
    const index = match3.indexOf("", 1);
    return [matcher[1][index], match3];
  });
  this.match = match2;
  return match2(method, path);
}

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/router/reg-exp-router/node.js
var LABEL_REG_EXP_STR = "[^/]+";
var ONLY_WILDCARD_REG_EXP_STR = "[^]*";
var TAIL_WILDCARD_REG_EXP_STR = "(?:|/[^]*)";
var PATH_ERROR = /* @__PURE__ */ Symbol();
var regExpMetaChars = /* @__PURE__ */ new Set(".\\+*[^]$()");
function compareKey(a, b) {
  if (a.length === 1) return b.length === 1 ? a < b ? -1 : 1 : -1;
  if (b.length === 1) return 1;
  if (a === "[^]*" || a === "(?:|/[^]*)") return b === "[^]*" ? -1 : 1;
  else if (b === "[^]*" || b === "(?:|/[^]*)") return -1;
  if (a === "[^/]+") return 1;
  else if (b === "[^/]+") return -1;
  return a.length === b.length ? a < b ? -1 : 1 : b.length - a.length;
}
var Node = class Node2 {
  #index;
  #varIndex;
  #children = createNullObject();
  insert(tokens, index, paramMap, context, keys) {
    let node = this;
    for (let i = 0, len = tokens.length; i < len; i++) {
      const token = tokens[i];
      const pattern = token.length === 1 ? token === "*" ? i === len - 1 ? [
        "",
        "",
        ONLY_WILDCARD_REG_EXP_STR
      ] : [
        "",
        "",
        LABEL_REG_EXP_STR
      ] : null : token === "/*" ? [
        "",
        "",
        TAIL_WILDCARD_REG_EXP_STR
      ] : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
      let nextNode;
      if (pattern) {
        const name = pattern[1];
        let regexpStr = pattern[2] || "[^/]+";
        if (name && pattern[2]) {
          if (new RegExp(regexpStr).test("")) throw PATH_ERROR;
          regexpStr = regexpStr.replace(/^\((?!\?:)(?=[^)]+\)$)/, "(?:");
          if (/\((?!\?:)/.test(regexpStr)) throw PATH_ERROR;
          if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr)) throw PATH_ERROR;
        }
        keys.push(regexpStr);
        nextNode = node.#children[regexpStr];
        if (!nextNode) {
          if (regexpStr !== "[^]*" && regexpStr !== "(?:|/[^]*)") {
            for (const k in node.#children) if ((regexpStr.length > 1 || k.length > 1) && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          }
          nextNode = node.#children[regexpStr] = new Node2();
        }
        if (name !== "") {
          nextNode.#varIndex ??= context.varIndex++;
          paramMap.push([name, nextNode.#varIndex]);
        }
      } else {
        keys.push(token);
        nextNode = node.#children[token];
        if (!nextNode) {
          for (const k in node.#children) if (k.length > 1 && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          nextNode = node.#children[token] = new Node2();
        }
      }
      node = nextNode;
    }
    if (node.#index !== void 0) throw PATH_ERROR;
    node.#index = index;
  }
  buildRegExpStr() {
    const strList = Object.keys(this.#children).sort(compareKey).map((k) => {
      const c = this.#children[k];
      const childStr = c.buildRegExpStr();
      return childStr === "" ? "" : (typeof c.#varIndex === "number" ? `(${k})@${c.#varIndex}` : regExpMetaChars.has(k) ? `\\${k}` : k) + childStr;
    }).filter(Boolean);
    if (typeof this.#index === "number" && this.#index !== -1) strList.unshift(`#${this.#index}`);
    if (strList.length === 0) return "";
    if (strList.length === 1) return strList[0];
    return "(?:" + strList.join("|") + ")";
  }
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/router/reg-exp-router/trie.js
var Trie = class {
  #context = { varIndex: 0 };
  #root = new Node();
  #index = 0;
  paths = createNullObject();
  insert(path, isStatic) {
    const keys = [];
    if (isStatic) {
      this.#root.insert(path.split(""), -1, [], this.#context, keys);
      this.paths[path] = [
        -1,
        [],
        keys
      ];
      return;
    }
    const paramAssoc = [];
    const groups = [];
    let markedPath = path;
    for (let i = 0; ; ) {
      let replaced = false;
      markedPath = markedPath.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (m) => {
        const mark = `@\\${i}`;
        groups[i] = [mark, m];
        i++;
        replaced = true;
        return mark;
      });
      if (!replaced) break;
    }
    const tokens = markedPath.match(/(?::[^\/]+)|(?:\/\*$)|./gs) || [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const [mark] = groups[i];
      for (let j = tokens.length - 1; j >= 0; j--) if (tokens[j].indexOf(mark) !== -1) {
        tokens[j] = tokens[j].replace(mark, groups[i][1]);
        break;
      }
    }
    this.#root.insert(tokens, this.#index, paramAssoc, this.#context, keys);
    this.paths[path] = [
      this.#index++,
      paramAssoc,
      keys
    ];
  }
  buildRegExp() {
    let regexp = this.#root.buildRegExpStr();
    if (regexp === "") return [
      /^$/,
      [],
      []
    ];
    let captureIndex = 0;
    const indexReplacementMap = [];
    const paramReplacementMap = [];
    regexp = regexp.replace(/#(\d+)|@(\d+)|\.\*\$/g, (_, handlerIndex, paramIndex) => {
      if (handlerIndex !== void 0) {
        indexReplacementMap[++captureIndex] = Number(handlerIndex);
        return "$()";
      }
      if (paramIndex !== void 0) {
        paramReplacementMap[Number(paramIndex)] = ++captureIndex;
        return "";
      }
      return "";
    });
    return [
      new RegExp(`^${regexp}`),
      indexReplacementMap,
      paramReplacementMap
    ];
  }
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/router/reg-exp-router/router.js
function endsWithWildcard(keys) {
  const tail = keys[keys.length - 1];
  return tail === "[^]*" || tail === "(?:|/[^]*)";
}
function covers(wildcard, target) {
  const last = wildcard.length - 1;
  for (let i = 0; i < last; i++) if (wildcard[i] !== target[i]) return false;
  return wildcard[last] === "[^]*" || target.length === last || target[last] === "/";
}
var RegExpRouter = class {
  name = "RegExpRouter";
  #handlers;
  #tries;
  constructor() {
    this.#handlers = { ["ALL"]: [] };
    this.#tries = { ["ALL"]: new Trie() };
  }
  #insertPath(method, path) {
    try {
      this.#tries[method].insert(path, !/\*|\/:/.test(path));
    } catch (e) {
      throw e === PATH_ERROR ? new UnsupportedPathError(path) : e;
    }
  }
  add(method, path, handler) {
    const handlers = this.#handlers;
    if (!handlers) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    const tries = this.#tries;
    if (!handlers[method]) {
      tries[method] = new Trie();
      handlers[method] = [...handlers["ALL"]];
      for (const p in tries["ALL"].paths) this.#insertPath(method, p);
    }
    if (path === "/*") path = "*";
    const methods = method === "ALL" ? Object.keys(handlers) : [method];
    const paths = checkOptionalParameter(path) || [path];
    for (const path2 of paths) for (const m of methods) {
      if (!tries[m].paths[path2]) this.#insertPath(m, path2);
      handlers[m].push([handler, path2]);
    }
  }
  match = match;
  buildAllMatchers() {
    const matchers = createNullObject();
    for (const method of Object.keys(this.#handlers)) matchers[method] = this.#buildMatcher(method);
    this.#handlers = this.#tries = void 0;
    return matchers;
  }
  #buildMatcher(method) {
    const handlers = this.#handlers[method];
    const trie = this.#tries[method];
    const staticMap = createNullObject();
    const handlerData = [];
    const [regexp, indexReplacementMap, paramReplacementMap] = trie.buildRegExp();
    const own = createNullObject();
    const entries = handlers.map(([h, p], i) => {
      (own[p] ??= []).push(i);
      return [h, trie.paths[p][1].reduceRight((map, [key, varIndex]) => {
        map[key] = paramReplacementMap[varIndex];
        return map;
      }, createNullObject())];
    });
    const wildcards = Object.keys(own).filter((p) => endsWithWildcard(trie.paths[p][2]));
    for (const path in trie.paths) {
      const [index, , keys] = trie.paths[path];
      const indexes = [...own[path]];
      for (const p of wildcards) if (p !== path && covers(trie.paths[p][2], keys)) indexes.push(...own[p]);
      const data = indexes.sort((a, b) => a - b).map((i) => entries[i]);
      if (index === -1) {
        const last = Math.max(-1, ...data.flatMap(([, map]) => Object.values(map)));
        staticMap[path] = [data, last === -1 ? emptyParam : path.match(regexp).slice(0, last + 1)];
      } else handlerData[index] = data;
    }
    return [
      regexp,
      indexReplacementMap.map((i) => handlerData[i]),
      staticMap
    ];
  }
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/router/smart-router/router.js
var SmartRouter = class {
  name = "SmartRouter";
  #routers = [];
  #routes = [];
  constructor(init) {
    this.#routers = init.routers;
  }
  add(method, path, handler) {
    if (!this.#routes) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    this.#routes.push([
      method,
      path,
      handler
    ]);
  }
  match(method, path) {
    if (!this.#routes) throw new Error("Fatal error");
    const routers = this.#routers;
    const routes = this.#routes;
    const len = routers.length;
    let i = 0;
    let res;
    for (; i < len; i++) {
      const router = routers[i];
      try {
        for (let i2 = 0, len2 = routes.length; i2 < len2; i2++) router.add(...routes[i2]);
        res = router.match(method, path);
      } catch (e) {
        if (e instanceof UnsupportedPathError) continue;
        throw e;
      }
      this.match = router.match.bind(router);
      this.#routers = [router];
      this.#routes = void 0;
      break;
    }
    if (i === len) throw new Error("Fatal error");
    this.name = `SmartRouter + ${this.activeRouter.name}`;
    return res;
  }
  get activeRouter() {
    if (this.#routes || this.#routers.length !== 1) throw new Error("No active router has been determined yet.");
    return this.#routers[0];
  }
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/router/trie-router/node.js
var emptyParams = createNullObject();
var order = 0;
var Node3 = class Node4 {
  #methods = [];
  #children = createNullObject();
  #patterns = [];
  #pattern;
  #params = emptyParams;
  insert(method, path, handler) {
    let curNode = this;
    const parts = splitRoutingPath(path);
    const possibleKeys = /* @__PURE__ */ new Set();
    let i = 0;
    for (const p of parts) {
      const nextP = parts[++i];
      const pattern = getPattern(p, nextP) || (nextP === void 0 && p && p.indexOf("*") === p.length - 1 ? p : null);
      const isParam = Array.isArray(pattern);
      const key = isParam ? pattern[0] : pattern || p;
      const child = curNode.#children[key] ||= new Node4();
      if (pattern && !child.#pattern) {
        child.#pattern = pattern;
        curNode.#patterns.push(child);
      }
      curNode = child;
      if (isParam) possibleKeys.add(pattern[1]);
    }
    const methodMap = createNullObject();
    methodMap[method] = {
      handler,
      possibleKeys: [...possibleKeys],
      score: ++order
    };
    curNode.#methods.push(methodMap);
  }
  #pushHandlerSets(handlerSets, node, method, nodeParams, params) {
    for (let i = 0, len = node.#methods.length; i < len; i++) {
      const m = node.#methods[i];
      const handlerSet = m[method] || m["ALL"];
      if (handlerSet) {
        handlerSet.params = createNullObject();
        handlerSets.push(handlerSet);
        for (let i2 = 0, len2 = handlerSet.possibleKeys.length; i2 < len2; i2++) {
          const key = handlerSet.possibleKeys[i2];
          handlerSet.params[key] = params?.[key] && !i2 ? params[key] : nodeParams[key] ?? params?.[key];
        }
      }
    }
  }
  search(method, path) {
    const handlerSets = [];
    this.#params = emptyParams;
    let curNodes = [this];
    const parts = splitPath(path);
    const curNodesQueue = [];
    const len = parts.length;
    let partOffsets = null;
    for (let i = 0; i < len; i++) {
      const part = parts[i];
      const isLast = i === len - 1;
      const tempNodes = [];
      for (let j = 0, len2 = curNodes.length; j < len2; j++) {
        const node = curNodes[j];
        const nextNode = node.#children[part];
        if (nextNode) {
          nextNode.#params = node.#params;
          if (isLast) {
            if (nextNode.#children["*"]) this.#pushHandlerSets(handlerSets, nextNode.#children["*"], method, node.#params);
            this.#pushHandlerSets(handlerSets, nextNode, method, node.#params);
          } else tempNodes.push(nextNode);
        }
        for (const child of node.#patterns) {
          const pattern = child.#pattern;
          const params = node.#params === emptyParams ? {} : { ...node.#params };
          if (typeof pattern === "string") {
            if (pattern === "*" || part.startsWith(pattern.slice(0, -1))) {
              this.#pushHandlerSets(handlerSets, child, method, node.#params);
              if (pattern === "*") {
                child.#params = params;
                tempNodes.push(child);
              }
            }
            continue;
          }
          const [, name, matcher] = pattern;
          if (!part && matcher === true) continue;
          if (matcher !== true) {
            if (!partOffsets) {
              partOffsets = [];
              let offset = path[0] === "/" ? 1 : 0;
              for (let p = 0; p < len; p++) {
                partOffsets[p] = offset;
                offset += parts[p].length + 1;
              }
            }
            const restPathString = path.slice(partOffsets[i]);
            const m = matcher.exec(restPathString);
            if (m) {
              if (!Object.hasOwn(params, name)) params[name] = m[0];
              this.#pushHandlerSets(handlerSets, child, method, node.#params, params);
              if (m[0].length === restPathString.length && child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params, params);
              for (const _ in child.#children) {
                child.#params = params;
                const componentCount = m[0].match(/\//g)?.length ?? 0;
                (curNodesQueue[componentCount] ||= []).push(child);
                break;
              }
              continue;
            }
          }
          if (matcher === true || matcher.test(part)) {
            if (!Object.hasOwn(params, name)) params[name] = part;
            if (isLast) {
              this.#pushHandlerSets(handlerSets, child, method, params, node.#params);
              if (child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, params, node.#params);
            } else {
              child.#params = params;
              tempNodes.push(child);
            }
          }
        }
      }
      const shifted = curNodesQueue.shift();
      curNodes = shifted ? tempNodes.concat(shifted) : tempNodes;
    }
    if (handlerSets[1]) handlerSets.sort((a, b) => {
      return a.score - b.score;
    });
    return [handlerSets.map(({ handler, params }) => [handler, params])];
  }
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/router/trie-router/router.js
var TrieRouter = class {
  name = "TrieRouter";
  #node = new Node3();
  add(method, path, handler) {
    for (const result of checkOptionalParameter(path) || [path]) this.#node.insert(method, result, handler);
  }
  match(method, path) {
    return this.#node.search(method, path);
  }
};

// node_modules/.pnpm/hono@4.13.23/node_modules/hono/dist/hono.js
var Hono3 = class extends Hono {
  /**
  * Creates an instance of the Hono class.
  *
  * @param options - Optional configuration options for the Hono instance.
  */
  constructor(options2 = {}) {
    super(options2);
    this.router = options2.router ?? new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] });
  }
};

// src/rules.ts
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function listProblems(name, value) {
  if (!Array.isArray(value)) return [`${name} must be an array`];
  const problems = [];
  if (value.length > MAX_LIST_KEYS) problems.push(`${name} holds more than ${MAX_LIST_KEYS} keys`);
  const seen = /* @__PURE__ */ new Set();
  for (const key of value) {
    if (typeof key !== "string" || !LIST_KEY_RE.test(key)) {
      problems.push(`${name} has a key that is not 1 to 128 printable ASCII characters without "@"`);
      break;
    }
    if (seen.has(key)) {
      problems.push(`${name} repeats a key`);
      break;
    }
    seen.add(key);
  }
  return problems;
}
function stateProblems(state) {
  if (!isRecord(state) || typeof state["enabled"] !== "boolean" || !Number.isInteger(state["rollout"]) || state["rollout"] < 0 || state["rollout"] > 100) {
    return ["not a valid state"];
  }
  const problems = [];
  for (const list of ["allow", "deny"]) {
    if (state[list] !== void 0) problems.push(...listProblems(list, state[list]));
  }
  if (problems.length === 0 && Array.isArray(state["allow"]) && Array.isArray(state["deny"])) {
    const deny = new Set(state["deny"]);
    if (state["allow"].some((k) => deny.has(k))) problems.push("a key is in both allow and deny");
  }
  return problems;
}
function isMultivariate(state) {
  return isRecord(state) && Object.hasOwn(state, "type");
}
var encoder = new TextEncoder();
function jsonBytes(value) {
  return encoder.encode(JSON.stringify(value)).length;
}
function sortedJson(value) {
  if (Array.isArray(value)) return value.map((v) => sortedJson(v));
  if (isRecord(value)) {
    const out = {};
    for (const k of Object.keys(value).sort()) out[k] = sortedJson(value[k]);
    return out;
  }
  return value;
}
function variantValueProblems(type, name, value) {
  if (type === "string") {
    if (typeof value !== "string") return [`variant "${name}" must be a string`];
    if ([...value].length > MAX_STRING_VARIANT_LENGTH) return [`variant "${name}" is longer than ${MAX_STRING_VARIANT_LENGTH} characters`];
    return [];
  }
  if (type === "number") {
    if (typeof value !== "number") return [`variant "${name}" must be a number`];
    if (!Number.isFinite(value)) return [`variant "${name}" must be a finite number`];
    return [];
  }
  if (!isRecord(value) && !Array.isArray(value)) return [`variant "${name}" must be a JSON object or array`];
  if (jsonBytes(value) > MAX_JSON_VARIANT_BYTES) return [`variant "${name}" is larger than ${MAX_JSON_VARIANT_BYTES} bytes in compact form`];
  return [];
}
var MULTIVARIATE_MEMBERS = ["type", "variants", "off", "enabled", "serve", "split", "targets"];
function definitionProblems(type, variants, off) {
  const problems = [];
  const names = [];
  if (!isRecord(variants)) problems.push("variants must be an object");
  else {
    names.push(...Object.keys(variants));
    if (names.length < MIN_VARIANTS || names.length > MAX_VARIANTS) {
      problems.push(`variants must hold ${MIN_VARIANTS} to ${MAX_VARIANTS} entries (found ${names.length})`);
    }
    for (const name of names) {
      if (!VARIANT_RE.test(name)) problems.push(`variant name "${name}" must match ${VARIANT_RE.source}`);
      problems.push(...variantValueProblems(type, name, variants[name]));
    }
  }
  if (typeof off !== "string") problems.push("off is required and names a variant");
  else if (!names.includes(off)) problems.push(`off "${off}" is not a variant`);
  return problems;
}
function stateRuleProblems(state, names) {
  const problems = [];
  for (const member of Object.keys(state)) {
    if (["rollout", "allow", "deny"].includes(member)) problems.push(`a multivariate state cannot have ${member}; use serve, split or targets`);
    else if (!MULTIVARIATE_MEMBERS.includes(member)) problems.push(`unknown member "${member}"`);
  }
  if (typeof state["enabled"] !== "boolean") problems.push("enabled must be a boolean");
  const serve2 = state["serve"];
  const split = state["split"];
  if (serve2 !== void 0) {
    if (typeof serve2 !== "string") problems.push("serve must name a variant");
    else if (!names.includes(serve2)) problems.push(`serve "${serve2}" is not a variant`);
  }
  if (serve2 !== void 0 && split !== void 0) problems.push("a state cannot have both serve and split");
  if (state["enabled"] === true && serve2 === void 0 && split === void 0) problems.push("an enabled state needs serve or split");
  if (split !== void 0) {
    if (!isRecord(split)) problems.push("split must map variant names to weights");
    else {
      let sum = 0;
      for (const [name, weight] of Object.entries(split)) {
        if (!names.includes(name)) problems.push(`split names "${name}", which is not a variant`);
        if (!Number.isInteger(weight) || weight < 0 || weight > 100) {
          problems.push(`split weight of "${name}" must be an integer from 0 to 100`);
        } else sum += weight;
      }
      if (sum !== 100) problems.push(`split weights must sum to 100 (found ${sum})`);
    }
  }
  const targets = state["targets"];
  if (targets !== void 0) {
    if (!isRecord(targets)) problems.push("targets must map variant names to key lists");
    else {
      const owner = /* @__PURE__ */ new Map();
      for (const [name, keys] of Object.entries(targets)) {
        if (!names.includes(name)) problems.push(`targets names "${name}", which is not a variant`);
        const listed = listProblems(`targets.${name}`, keys);
        problems.push(...listed);
        if (listed.length > 0) continue;
        for (const key of keys) {
          const other = owner.get(key);
          if (other !== void 0 && other !== name) problems.push(`a key is targeted at both "${other}" and "${name}"`);
          else owner.set(key, name);
        }
      }
      if (owner.size > MAX_LIST_KEYS) problems.push(`targets hold more than ${MAX_LIST_KEYS} keys`);
    }
  }
  return problems;
}
function multivariateProblems(state) {
  if (!isRecord(state)) return ["not a valid multivariate state"];
  const type = state["type"];
  if (typeof type !== "string" || !MULTIVARIATE_TYPES.includes(type)) return [`type must be one of ${MULTIVARIATE_TYPES.join(", ")}`];
  const variants = state["variants"];
  const names = isRecord(variants) ? Object.keys(variants) : [];
  return [...definitionProblems(type, variants, state["off"]), ...stateRuleProblems(state, names)];
}
function normalizeMultivariate(state) {
  const out = {
    type: state.type,
    variants: sortedJson(state.variants),
    off: state.off,
    enabled: state.enabled
  };
  if (state.serve !== void 0) out.serve = state.serve;
  if (state.split !== void 0) out.split = sortedJson(state.split);
  const targets = {};
  for (const name of Object.keys(state.targets ?? {}).sort()) {
    const keys = state.targets?.[name] ?? [];
    if (keys.length > 0) targets[name] = [...keys].sort();
  }
  if (Object.keys(targets).length > 0) out.targets = targets;
  return out;
}
function normalizeState(state) {
  const out = { enabled: state.enabled, rollout: state.rollout };
  if (state.allow && state.allow.length > 0) out.allow = [...state.allow].sort();
  if (state.deny && state.deny.length > 0) out.deny = [...state.deny].sort();
  return out;
}
function buildRules(snapshot, project, environment) {
  const flags = snapshot.projects[project]?.environments[environment];
  if (!flags) throw new Error(`no environment "${environment}" in project "${project}"`);
  const out = {};
  const variants = {};
  for (const name of Object.keys(flags).sort()) {
    const state = flags[name];
    if (isMultivariate(state)) variants[name] = normalizeMultivariate(state);
    else out[name] = normalizeState(state);
  }
  const doc = { schemaVersion: RULES_SCHEMA_VERSION, revision: snapshot.revision, project, environment, flags: out };
  if (Object.keys(variants).length > 0) doc.multivariate = variants;
  return doc;
}
function serializeRules(rules2) {
  return JSON.stringify(rules2);
}

// src/client/sha256.ts
var SHA256_K = new Uint32Array([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);

// src/rollout.ts
var encoder2 = new TextEncoder();
function toBytes(data) {
  return typeof data === "string" ? encoder2.encode(data) : new Uint8Array(data);
}
async function sha2562(data) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", toBytes(data)));
}
function toHex(bytes2) {
  let out = "";
  for (const b of bytes2) out += b.toString(16).padStart(2, "0");
  return out;
}
async function sha256Hex(data) {
  return toHex(await sha2562(data));
}
async function bucket(flag, key) {
  const digest = await sha2562(`${flag}:${key}`);
  const view = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  return view.getUint32(0, false) % 100;
}
async function isEnabled(flag, state, key) {
  if (!state.enabled) return false;
  if (key !== void 0) {
    if (state.deny?.includes(key)) return false;
    if (state.allow?.includes(key)) return true;
  }
  if (state.rollout === 100) return true;
  if (key === void 0) return false;
  return await bucket(flag, key) < state.rollout;
}
function chooseVariant(state, key, bucketOf) {
  if (!state.enabled) return state.off;
  if (key !== void 0 && state.targets) {
    for (const name of Object.keys(state.targets).sort()) {
      if (state.targets[name]?.includes(key)) return name;
    }
  }
  if (state.split) {
    if (key === void 0) return state.off;
    const b = bucketOf();
    let cumulative = 0;
    for (const name of Object.keys(state.split).sort()) {
      cumulative += state.split[name] ?? 0;
      if (cumulative > b) return name;
    }
    return state.off;
  }
  return state.serve ?? state.off;
}
async function variantName(flag, state, key) {
  const b = state.enabled && state.split && key !== void 0 ? await bucket(flag, key) : 0;
  return chooseVariant(state, key, () => b);
}
async function variantValue(flag, state, key) {
  return state.variants[await variantName(flag, state, key)];
}
async function evaluate(flags, key) {
  const result = {};
  for (const name of Object.keys(flags).sort()) {
    const state = flags[name];
    if (!state) continue;
    result[name] = isMultivariate(state) ? await variantValue(name, state, key) : await isEnabled(name, state, key);
  }
  return result;
}
function serializeBody(flags, revision) {
  const sorted = {};
  for (const name of Object.keys(flags).sort()) {
    const value = flags[name];
    sorted[name] = typeof value === "boolean" || value === void 0 ? value === true : sortedJson(value);
  }
  return JSON.stringify({ flags: sorted, revision });
}
async function etagFor(body) {
  return `W/"${(await sha256Hex(body)).slice(0, 32)}"`;
}
function ifNoneMatchMatches(header, etag) {
  if (!header) return false;
  const strip = (v) => v.startsWith("W/") ? v.slice(2) : v;
  const target = strip(etag);
  for (const raw2 of header.split(",")) {
    const candidate = raw2.trim();
    if (candidate === "") continue;
    if (candidate === "*" || strip(candidate) === target) return true;
  }
  return false;
}

// src/server/panel/ui-assets.generated.ts
var bytes = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
var UI_ASSETS = {
  "/": { contentType: "text/html; charset=utf-8", body: '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n    <meta name="color-scheme" content="dark light" />\n    <meta name="theme-color" content="#0f0f0f" />\n    <title>Switch</title>\n    <link rel="icon" href="/panel/assets/icon-B-5JUB31.svg" type="image/svg+xml" />\n    <script type="module" crossorigin src="/panel/assets/index-DnR5v8IT.js"></script>\n    <link rel="stylesheet" crossorigin href="/panel/assets/style-BCGz5X_V.css">\n    <link rel="manifest" href="/panel/assets/manifest-1a37e453.webmanifest" />\n  </head>\n  <body>\n    <div id="root"></div>\n  </body>\n</html>\n' },
  "/panel/assets/icon-192-8d580653.png": { contentType: "image/png", body: bytes("iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAYAAABS3GwHAAAGQklEQVR42u3dPY4jVRSG4drBdTgBgSEkcgAhyAFCZPRkSAQUEhGCiGBEgORoAmICEmRNQkgvgKCX0BkbYAG9BKMjqiVr1J62y2XX/Xmu9Catabfn1PnuPX9V1XUZrJTSMqV0k1LapJS2KaW7lNJ9SmmHKrgfrul2uMZxrZddq2tw+D6ldJtSeuAgzfIw+EBfvSBSSovhP2pnx7tOivCRRW27/dbFxYlsiz4VUkrrIe5zMXEO4UNrOz6cCLmfCEOGL6nFJZPmTY6Ov5Lc4srJ8ioX5+/t+pjpNOjndn6xPmbPDeaq6avwIKdK0eKazi/eR455wYLzgwg4P4hgegGI+VFMTqDaA9WhCev8DIoS6afo8GpyoeRm2eocAUh6UXxSfM5gGwOiBjanOv9S6IPKQqGlqg9UhY68k4vBUCNrDS9okD0T+zMUamYp9odc4MCwGwOhBRZGHmBEQtcXusOSX7SeDAt/0HQYNDyhl1HQErf7AjD3g+bmg8T/kAcMb+tgDLTIjbl/tH2fgPEHND0WYfoTTU+H6gCj6Y4wI6BlCAAEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAQAEABDAlXjx3ovdx599tPv65692r978tNv89cvuj39+3/3575umCRuELcImYZuwUdiKACrggw/f37384cvdr3+/bt7RTyVsFrYLGxJAYcQuFjsaR56GsGXYlAAKcPw4zjntZQjb1iaErpZQx45/3ROhltCoeAF88c3nktmZkuewPQHMyI+/fc8ZZyauAQHMUNJU2cmrYlRq6bTj/GhZBB3nR8siKEoAnP8853zs9u4TP5vSrvFZBCDhzaJKEzb79OUnR9s4/m38zrlVtZIS466UUienPt7xY2c/JxSJ343POEcIpZRIuxKaXOr8x/Hd628njcHjs+IzxwqxhGZZ9gLQ4T3O2S45ohCfPWYTimtHAGcanoM/n3ReY6eNvzEmWc59dihrARhsy6vsOKYMHdeQAOz+Fwl75oixx+RkOZ8Cndi/TOZ0qlM3p5xzgS7Xyg8nf3e1Z+5rdGp1KNeKUJYCiFvxOPrh0CeHcYP4DqeEQnFNCcDIw9lEgyqX6xTfpfQRiewEEDsLR8979x97CuQ4KNep/rj55FozWjlWg7ITwCnHamucMth2LeI7lRi+ZSsA5c/D5FpKLLkcmp0AdH/Lm7M/tmiRY1c4OwGY/CyvmXTsqR3XlgAmOk6VP8vM2wiAAAiAAAiAAAiAAAiAACTBkmACUAZVBiUAjTCNMAIwCmEUwjAcZzcMZxwaxqHdEAM3xLglEm6JdFM83BTvsSjwWBQPxoIHY3k0Ijwa0cNx4eG4Ho8Oj0f3ggx4QYZXJMErkrwkD16S5zWp8JrUGgXgRdnKsk0LgAg4f/MCIALO37wAJMZu0iGAvRKpPsE8VaZSSp1VC+CxWaZjfN1HtJTQ5GpGAPstewN0lyNsm/tsT9MC2BeCE2HaHb82x69aAPuhUdyKp2I0rrITtqsl1GlSAG+XTmMXe+x+xnEuef4/mQ1bPHaJw0alljQJACAAgAAAAgAIACAAgAAAAgAIACAAgABAAIwAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAoEAB3DMEGuU+BHDHEGiUuxDAliHQKNsQwIYh0CibEMANQ6BRbkIAS4ZAoyy7WCmlB8ZAYzx0jyuldMsgaIzbfQH0DILG6PcFIA9Am/H/ngh0hNFOB/jtJQxCk+HPngAWDINGWHRPLWMRaGL84dCSDKO55PcJEZgORb3Tn8+tlNKaoVAp6+6YJRdAU7H/gVzAfBCqmft5NvZ/QgTuE0A9c/9jlu4wquz6niCAlVAIhYc+q+6cZUQCVY08jBSBqhDqrfocKQINMtTT8BohgIWkGCUkvQeH3YgAnJ8IwPknEYGcANnE/FdzftUhVF3tGdkn0CzDHE2uvsthDR1jeQGuGe+vutzWMEDnNMAld/1Nl/MaRqnlBpg81j95pHlmIaxVijBRhWfdlbqcCGhixz+yd9BLlvFMctvPUtOf4VToh6dSS5rbTmpvB19Ydq2uQRA3QxVpO8R9Toq6dva74dpuhmudhcP/B5OpmctabkcDAAAAAElFTkSuQmCC") },
  "/panel/assets/icon-512-0842431f.png": { contentType: "image/png", body: bytes("iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAYAAAD0eNT6AAAT3ElEQVR42u3dr44cxxYH4HmDNjQImAQ6ZIGtIFsDrCjMXnalC7KWjCJHWsnAusDSIIOQBg4IiUYmF9oPEDDYaFjogvsA+wh7dVY90WZjj/fPzHRVna+lDyW2d3umq35ddapqMnEVcXVdNxscd10377qu77puecGq67ozgMKtLrVd/dCmHa/bOS2+K2MnPx0egHgYFsPDcarBABI6HdrAxdAmRts41VO4Wujs71zo7HX0ANcLButQcEeP4qqhw386DHcZrgfY7rRCP7SxAoGriE7/YJjXWnpAAfZmObS9B3oi1747/UiiJx5CgNGdDG2yMODS6QMIAy7X7eb0j8znA1RbN3CkZsB13bf9hYcHoBkLowKuTR3/kWI+gOaLB4/0eK6Lw/zm9gFy1QqYHkjc8c9tzgOQftOhuSCg4wdAEHA1OsdvqB+AjVMDesx2Ov6Zjh+AawYBpxZW3PFPVfUDcMtVA04orKzzn/viArAlcz2r4X4ATAu4Cqvu731BAdix3moBb/0AGA1wjdT5e+sHYLTRAD3x/jv+A6f0AVCAlYOG9ruhj538AChpJ0EbCO2483dMLwClWuipd7OpjyF/AGqYErB50Bbn+w35A1DTlIC6gC3M9/syAVAjdQG28wUgKdsIK/YDQHGga9OWvh98WQBozAdbCG/u/FX6A9DyCgEhQOcPgBCg89f5AyAE6PwBQAjQ+QOAEKDzBwAhoM4AYKkfAAxLBG3yAwA2C7K9LwAkMm+183ewDwBsdtRa53/gQwWAKzlopfOfDmcj+1AB4Muiz5y2EAAs9wOAay4PVPEPAFYGKPoDAEWBZRf9mfcHgNvXAxyY9wcA9QDFdv69DwsAtqovvfOf+ZAAYCdmJZ/wd+IDAoCdOCny5EBD/wCQbCrA0D8AJJwKMPQPAPubCnDELwDkNB+785/6EABgFNMxA8DSBwAAo1gq/AMABYEK/wBAQaCT/gCgZUf76vzt+AcABY0C7GWHQMv+ACDZssDh7f/UjQaAopzudBTA2z8AJBsF8PYPAAlHAVT+A0DCFQEq/wEg2b4A3v4BIOEogD3/AaAay211/gduJgBU5WAbAWDhRgJAVRbbWPrnRgJAfe4o/gMAxYDXCgArNxAAqrRS/AcAigGvHAB6Nw4Aqtbb+Q8A8jkx/A8ApgEM/wOAaQDD/wCQexrA8D8AJJwG6Lru2I0CgKYcO/kPAPJZ2vsfAHK6sykAPHWDAKBJTy3/AwDLAR3+AwAJrMz/A4A6gL8CwMyNAYCmzT4VAOZuDAA0bW79PwDYD+A8AJy6MQDQtNPLnf/UTQGAFKYKAAEgcyGgAkAASFgI2HXdwg0BgBQWVgAAQOaVAFYAAEDClQBuBgDkYQUAAGRdCSAAAEDOAHDsRgBAKsf2AACAjHsBdF3XuxEAkEpvDwAAyLgXgAAAAAIAAJAkAKzcCABIZWUXQABISAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQACgWN9+d+/sweP7Z//+z7/OvXr38mz+/vW5tx/7s//+7x0UK76j6+9rfHfX3+P4Tsd32zOOAEB6d7+6+1dHHw3lL3+80YGQQnzX1+EgnoF4FrQJCAA03eE/Onx49vzNM509fCIUxLMRz4hAgABA9b659/XZ4YsnOny4QSCIZyeeIW0JAgA6fRAGQACgLD/8+P154ZMGG3YnnrF41rQ5CACM/rYf85a///mbxhn2KJ65ePaMCiAAsPeO/+dff9IQQwHiWRQEEADY+Rp9w/xQ7vSAvQYQAPDGD0YEQADg5mv3Y55Rowr1iWfXngIIANyoql9xH9RfLGjVAAIA5vlBfQAIAPxT7E2usYR2xTOurUMA4G9Ffnbugzw7CyoSRADAXD+oDUAAIFuFv6V9YMmglQICAIb8AVMCCAC0XOVvyB+4PCVglYAAQOPz/Ro74HPUBQgANCjOE9fAAV8SbYU2UwCgEYr9gOsWB2o7BQB0/oAQgACAzh8QAhAA0PkDQgACADp/QAhAAEC1P2B1AAIA1vkD9glAAGDrO/xpoGA73n7sz+bvX58fnxtvvg8e3z+3acvc+G/r/y/+TPzZ+Dvi72rp3tgxUACgsL39be8Lt9sPPzrs6Lx3cThO/J3xd8e/Ufs5HNHWODtAAKCQU/0c7APX9+rdy/Mh7TFOw4t/M/7t+BlqDUxOERQAUPEPVXVcY3X6XwoDtQV5KwMEABT9QRWdVQ1z1/Ez1hTqFQUKAJj3h2I7/hrnq+NnriEIqAcQABiBeX/YPL/fQscUv0PpdQLRFmmTBQD2JCqJNfLw6eV7UW3f2jMfv1PJywmjTdI2CwBY7w86oYTh3/4AAgA7FhuLaOzh70PQmTqf+F1LnAKMtkkbLQCg6h/2VuSXcT16/M4lFglaFSAAsKMHXtU/6GxKfimINsoGQQIAW/b8zTONPgydjPnmv08JlPRyEG2Vz0UAYItLgTT8oPOvJQTYG0AAwHa/YP/5hOeC2CZYAMCyP9D5Jw0BRmoEACz7A4VlCQuGLQsUADD3D+b8k9YEqAUQADD3D4aRE04fqgUQAPD2D9b5J90nwCiAAIB1/+DNMeFIon0BBACuya5/qPjXDrSwMiDaMp+DAIA9/8G8f8J6ANM5AgCW/oFz5Ucy5lHClgQKACj+g896+7HXBuxY3GPFgAgAhTp88URnQEoPHt/XBuxY3OOxPt9o23wGAgAblLKNJ+zTq3cvPf97Evd6rOJO918AwPA/GB5O2M74nAUADP+DNf8J9wYwDSAAYPgfvBUmHAUwDSAA8JnNOnQGePun9VEAmzwJAFzy6PChDgGb/tD85kDR1rn/AgD2/if5lr+e/XzTjs4GEAAw/4/T/jz7CbcdF/wEAMz/k5y54Lxtj89eAKCA3bnAxj82BrLrowBAwkM6wPC/aQCHPgkAJNuaEwz/M8Y0gBEgAQAFgKj+J2Eb5DsgADDQKZCJ4V/TkMF9FwBsxjHSZhzg2F/GLES2CZQA4MGzAgDz/ySsAxAEBQBDb1YAkMjbj73nvlDx2ZgKEgAQAGAn5u9fe+4LFZ+NACAAYAkgaPS9jFgKKADQUuqGMR2+eOK5L1R8NkaDBAAEAFD4pSBZABAAaKnwBgQASggACkIFAJsA6RRI5Jt7X3vuCxWfjc2ABAAEANDga498HwQABADQ4GuPfB8EAAQA0OBrj3wfBAAEANDga498HwQABADQ4GuPfB8EAAQA0OBrj3wfBAAEACwD9NxbBigACADYCAgbAWEjIAQAWwGDAICtgBEABABwGBAOA0IAaJTjgHEcMCVwHLAAQOMPHYzJW5/RSGFQAEAAICGFXwqSBQABgJEKb2Bsd7+669kvTHwmCkIFAPbs2+/u6RSwEoB0LyLR9rn3AoDNgHQKKAQk2VSk+y4A0HVnv/zxRsdAGvF999znboN8BwQALAVEHQAJ5/8tARQAsBKApH748XvPfiHiszANJABgJQB4AzQCqRBUAKDlITgwDcBYbY/PXgBAISCmAUg2/K8AUADgkudvnukUsBqA5l88oq1z7wUALnh0+FCnQDo2g8m3CVm0de6/AIA6AJL7+defPP8jiXtv/l8AcCPUAcBovrn3ted/z+Kem/ZBACjI4YsnOgSMAtDs23+0ce6/AEBBqRyMAmhnfM4CAKYBwMZANv4x/C8AYBoA7A5n11HD/wIApgFgR95+7LUBOxb32PA/AkDB5u9f6xBIySExbR46Fm2az0AAoNDtOcHmQDb9se2zAEABfv/zN50BabcItlnMdjcZG7O4ONoyn4MAgLMBwN4ASdb82/tfAEAxIBg2TjydqPhPAKDC5A7qAcz7G8kRADAKAKPMHwsBN+v8S6gj8vYvAGBJINwqBCgKvF7RXwmdv6V/AgANDOOBlQEq/k3fCACoBQAhQOdv7l8AQC0AqAkw52/uXwDAvgAgBKTu/K37FwBotLAH7BNgnb+CTQEAZwTA6HPNGTuc+J1LrA0SygQALAuEvRYHZpoSiN+1lGI/y/4EACwLBEcJ78GYR/pa9icAoBGAYr392J89eHy/uWc+fqf43YQvBACKHAKEUrx697KJpWjxO8TvUvoUjDZZAGDPDYNVAfDlIsEag0D8zDVsABZtkDX/AgBWBUDRQaCGOer4GWva+VPVvwCAbYKhmhUD0WmVtHQwfpb4mWqb1rPdrwCA/b+h2jqBscLAutMvfX7fuQwCAOoBoPmRgahkj2r7XXRs8XfG3x3/Ru2B3by/AID9AaDp5YSxsU102Icvnpx33mFTxxf/bf3/xZ+JPxt/R8nL96z3FwDcCEWBAIr+BABqFm8eGipg26Jt0cYKAFgZACRbRqltFQAQAgCdPwIAQgCg80cAQAgAdP4IAAgBgM4fAQCrAwDV/ggA2CcAsM4fAYC97Rho22Dg8va+dvgTAEhydoADhID1OQj29hcASHaKoOJAUOznVD8BgMR1AaYEIN+Qv/l+BABMCYAhfwQAMovjSzWQ0K54xrV1CAB8dpVAnGGusYR2xDOtyh8BALUBYK4fBAA2rxR4/uaZhhQqFM+uCn8EAG5dJGjJINSztE+RHwIA6gPAPD8IABgRAG/8IACwhSAQ84yKBWH/xX3x7On4EQAoYtWA6QHY/TC/qn4EAIodFYjzxO0sCNvbuS+eKW/7CAAIA6DTBwGAevYUeHT48HzeUiCAf3b48WzEM2LtPgIAzQeCB4/vn+9N/urdS6GAVJ19fOfjux/PgA4fAQCGvQbWwWAdDqLwKbz92OtAKFp8R9ff13Unv+7ordFHAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAQABwEwBAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAEAAAAAEAAAQAAEAAAAAEAABAAAAABAAAQAAAAAQAAKC4ALByIwAglVUEgKUbAQCpLAUAABAAAIAsAaB3IwAglT4CwNyNAIBU5hEAjt0IAEjlOALAzI0AgFRmAgAAZAwAcbkRAJDHZH11XXfqhgBACqcXA4C9AAAgyx4AFwLAwg0BgBQWFwOAvQAAIMseABcCgJUAAJBpBcAQAKZuCACkMJ1cvKwEAIBEKwCsBACAhCsAFAICQMICQIWAAJCwAPBCALjjxgBA0+5MPnV1XbdycwCgSavJ566u63o3CACa1G8KAE/dIABo0tNNAUAdAABkmv+3HwAAJFr//4kAcOxGAUBTjq8SAA7cKABoysHkKlfXdSduFgA04WRy1ctyQABIsPzPNAAAJB/+Nw0AAAmH/00DAEDC4X/TAACQdPjf4UAAUL3V5KZX13VHbiAAVOnoNgHA2QAAUKc7k9tcXdct3EQAqMpicttLMSAAJCn+c0IgAFRrOdnWpRgQABIU/9kZEACqdDLZ9mUUAACSvf1fWBJ46uYCQJFOb730b0MImLvBAFCk+WRXl1EAAEj29m8UAAASvv1fGgWwIgAACqn83/nbvxUBAJCg8t++AACQbN3/FQLAzI0HgFHNJmNczggAgNEsJ2NdXddNfQAAMIrpZMzLskAAaHDZn4JAAEhe+KcgEACSFv5tCAG9DwUAdqqflHbZIRAAdjv0v7cd/0wFAIChf1MBAGDof2MIWPmwAGArVpNarq7rDoaziX1wAHBz0ZceTGq6nBgIALd2NKnx6rpu4cMDgBtZTGq+1AMAQMPz/l84MEg9AABcfd5/OmnhGooCfagA8GUHk5YuRYEA0GjRn6ODAeDG5pOWLysDAKCxiv9rhIAPPmwAOPdhkuUaTg60PBCA9Mv9ij3hTwgAAJ2/EAAAOn8hAAB0/kIAAOj8hQAA0PlfNQRYIghAc0v9dP42CwLAJj8u2wYD0LC5Ht0BQgDkcqQnv/1Rwqe+SABU4rS5I31HDAFTKwQAqKTSf6rnVhwIgGI/1xbrAkwJAFDSkL/5/j3WBZgSAKCEIX/z/SMEgd6XD4CR9HricUPArOu6E19EAPYk+pyZHricLYSNBgCw87d+W/oaDQDAW7/LNsIANMp2vhVuHrT0xQXghpY29TEtAIDhflfFGwgJAgBs6vht6NPwaoG5nQQBuLST31x1vyAAgI7flSAImBoASDjUr+N3XawRsGoAoO2qfnP8rs8GgQPHDgM0ZeHAHtdNpgecOghQn5Vhfte2RgV6tQIAxc/t9972XcIAgE7f5dpZGDhWPAiw92K+Y52+q6SagadDElU3ALDd+fx+aGPN6buqCASzYZOJpU2HAK68Oc9yaDtnOnxXK6FgeiEULAQDQEd/3hauO3sn77lShoPZ4Hh4GPrh4VgzrQDUMlx/se3qhzbteN3OafHLuP4PrltDrVnUF2gAAAAASUVORK5CYII=") },
  "/panel/assets/icon-B-5JUB31.svg": { contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#0f0f0f"/><rect x="96" y="176" width="320" height="160" rx="80" fill="#a6e3a1"/><circle cx="336" cy="256" r="52" fill="#0f0f0f"/></svg>\n' },
  "/panel/assets/index-DnR5v8IT.js": { contentType: "text/javascript; charset=utf-8", body: 'var e=class extends Error{constructor(e){let t=Error,n=t.stackTraceLimit;n&&(t.stackTraceLimit=0),super(),n&&(t.stackTraceLimit=n),this.source=e}},t=class extends Error{constructor(e,t){try{var n=String(t instanceof Error?t.message:t)}catch{}super(n,{cause:t}),this.source=e}};function n(e){return e instanceof t?e.cause:e}var r=1024,i=2048,a=4096,o=8192,s=16384,c=1<<17,l=1<<18,u=1<<19,d=1<<22,f=1<<23,p=1<<20,m=1024,h=1<<21,g=1<<22,_={},v=typeof Proxy==`function`,y={},b=Symbol(`refresh`),x=Set;function S(e){let t=e.pe;for(;t;)t.R|=32,S(t),t=t.Ge}var C;function w(e){try{e()}catch(e){C||=[e],N()}}function T(e){let t=C;if(C=void 0,t&&!e)throw t[0]}function E(e,t=!1,n){let r=e.R;if(r&64)return;t&&(n||e.T===null||e.T.me===null&&e.T.Le===null||E(e,!1,!0),e.R=r|64,e.X&&(qt(e),(e.m&1&&e.T?.Re!=null||r&2048||ft.length)&&N()));let i=n?e.T.me:e.pe;for(n?e.T.me=null:e.pe=null;i;)i.l&=-33,kt(i,j),Rt(i),i.Me=i,E(i,!0),i=i.Ge;if(n||(e.be=0),t&&!n&&!(r&32)&&e._parent!==null&&!(e._parent.R&64)){let t=e.Me,n=e.Ge;t===null?e._parent.pe=n:t.Ge=n,n!==null&&(n.Me=t),e.Me=null}if(ee(e,n),t&&e.ze){let t=e.ze;e.ze=void 0,w(t)}}function D(e,t){let n=e.pe;t.Me=null,t.Ge=n,n!==null&&(n.Me=t),e.pe=t}function ee(e,t){let n=t?e.T.Le:e.ke;if(n){if(t?e.T.Le=null:e.ke=null,Array.isArray(n))for(let e=n.length-1;e>=0;e--)w(n[e]);else w(n)}}function te(e,t){for(;e.l&4&&e._parent;)e=e._parent;if(e.id!=null)return ie(e.id,t?e.be++:e.be);throw Error()}function ne(e){return te(e,!0)}function re(e,t,n){return e?.id??(t?n?.id:n?.id==null?void 0:ne(n))}function ie(e,t){let n=t.toString(36),r=n.length-1;return e+(r?String.fromCharCode(64+r):``)+n}function O(){return I}function ae(e,t=I){return t&&(t.ke?Array.isArray(t.ke)?t.ke.push(e):t.ke=[t.ke,e]:t.ke=e),e}function oe(e=!0){E(this,e),C&&!P.Y&&T()}function se(e){let t=I,n=e?.transparent??!1,r={id:re(e,n,t),l:n?4:0,R:0,Qe:!0,Ke:t?.Qe?t.Ke:t,pe:null,Ge:null,Me:null,ke:null,A:t?.A||y,be:0,T:null,_parent:t,dispose:oe};return t&&D(t,r),r}function ce(e,t){let n=se(t);return er(n,e,oe.bind(n,!0))}var le=null,ue=null,de=null,fe=null,pe=null,me=null,he=null,ge=null,_e=null,ve=null,ye=null,be=null,xe=null,Se=null,Ce=null,we=null,Te=null,Ee=null,De=null,Oe=null,ke=void 0,Ae=[];function je(e,t=null){let n={ln:[],rn:[[],[]],fn:[],eo:null,_parent:t,P:e,Pe:null,tt:0,nt:!1,nn:null,Ue:!1,un:!1,I:null};return e||Ae.push(n),n}var Me=null,k=null,Ne=null;function Pe(e,t){if(P.Y&&!t||k!==null)return Le(e);Ne===null?Ne=Ie(e):Re(Ie(e),Ne),N()}function A(e){return e.T.Re=Ie(e.T.Re)}function Fe(e){return e=Ie(e),Ae.indexOf(e)===-1?null:e}function Ie(e){for(;e.eo!==null;)e=e.eo;return e}function Le(e){let t=e&&Fe(e),n=k;n===null?(e===null||t)&&(k=t||je(!1)):t&&Re(t,n),P.Y||N()}function Re(e,t){e=Ie(e),t=Ie(t),e===t||e.P||t.P||(e.eo=t,t.tt+=e.tt,t.nt||=e.nt,dt(t.ln,e.ln),dt(t.rn[0],e.rn[0]),dt(t.rn[1],e.rn[1]),dt(t.fn,e.fn),e.I!==null&&dt(t.I??=[],e.I),Ae.splice(Ae.indexOf(e),1))}function ze(e){return e.tt!==0||Ve(e.ln,e)||!!pe?.(e)}var Be=null;function Ve(e,t,n){for(let r=0;r<e.length;r++){let i=e[r];if(!(!(i.m&1)||i.R&64||i.l&8192||i.T.Re!==null&&A(i)!==t||n&&!n(i,t))){if(i.i===1){if(He(i,Be??t))return!0}else for(let e=i.o;e!==null;e=e.t){let n=e.u;if((n.i===1&&n.m&1||n.R&2048||n.l&16384&&n.m===1)&&(e.Ne===n.de||n.T?.U!=null)&&!(n.R&64)&&He(n,Be??t))return!0}}}return!1}function He(e,t){return!ve?.(e)&&!(e.R&32&&Ue(e,t))}function Ue(e,t){for(;e?.R&32;)e=e._parent;return e?.l&256&&e.T?.Re!=null&&A(e)===Ie(t)}var We=[];function Ge(e){We.push(e)}var Ke=[];function qe(e){kt(e,j),e.R&=-4,Ke.push(e)}function Je(e,t){e.l|=256,Ye(e,t)}function Ye(e,t){let n=L(e);n.Re!==t&&(n.Re=t,t.ln.push(e))}function Xe(e,t){for(let n=e.pe;n!==null;n=n.Ge)n.T?.Re?.P||(n.X!==void 0&&(n.l&256||Je(n,t),n.l|=p),Xe(n,t))}var j={et:Array(2e3).fill(void 0),p:!1,Fe:0,Et:0},M=0,Ze=!1,Qe=!1,$e=!1,et=0,tt=0,nt=0;function N(){Qe?ot():Ze||(Ze=!0,!et&&!P.Y&&queueMicrotask(Ct))}var rt=Symbol.for(`solid-js/root-error-hook`),it=`[REACTIVITY_HALTED]`;function at(e){if(Qe)return;Qe=!0,T(!0);let t=it,n=e!==void 0&&globalThis.reportError;n||e===void 0?console.error(t):console.error(t,e),n&&n(e)}function ot(){$e||($e=!0,console.error(it))}var st=class e{rn=[[],[]];Y=!1;flush(){if(!this.Y){this.Y=!0,Hn(),Me=null,Ne=null;try{Ut(),Mt(j,e._e),this.settle(),M++,Ze=j.Et>=j.Fe||ft.length!==0,this.run(1),this.run(2)}finally{this.Y=!1,Ne=null}}}settle(){de?.()&&Mt(j,e._e);let t=k;k=null,ue?.(t);let n=t!==null&&!t.P?Ie(t):null;if(n!==null){let e=ft.length;for(let t=0;t<e;t++){let e=ft[t];if(!(e.l&2304)&&(e.T===null||e.T.Re===null||!e.T.Re.P)){if(e.ue===_&&e.m&4&&e.i!==1)continue;if(e.ue!==_&&!(e.m&5)&&e.T?.me==null&&e.T?.Le==null&&!e.T?.Te&&Zn(e,e.le,e.ue)){e.ue=_,e.l&=-129;continue}Je(e,n)}e.l&128&&Xe(e,n)}ft.length=0,xe?.(n),Ke.splice(0)}else{St();for(let e=0;e<We.length;e++){let t=We[e];t.T?.U==null&&!t.Ae&&Lt(t)}}We.length&&=0;let r=this.rn;this.rn=[[],[]];for(let e=Ae.length-1;e>=0;e--){let t=Ae[e];ze(t)||(k&&Ie(k)===t&&(k=null),Ae.splice(e,1),fe?.(t),lt(t),e=Ae.length)}Se?.();let i=n&&Fe(n);Ce?.(i);let a=i!==null;for(let e=0;e<2;e++)a&&dt(i.rn[e],r[e]),this.rn[e]=a||this.rn[e].length?[].concat(a?[]:r[e],this.rn[e]):r[e];if(Ke.length!==0){let e=Ke.splice(0).sort((e,t)=>e.he-t.he);for(let t=0;t<e.length;t++)e[t].R&64||mn(e[t])}ye?.()}run(e){let t=this.rn[e-1];t.length&&(this.rn[e-1]=[],wt(t,e))}enqueue(e,t,n=Me){e&&(n?.P?n:this).rn[e-1].push(t),N()}notify(e,t,n,r){return ge?.(e,n&t,r)?!0:t&1?(n&1&&Me===null&&Le(null),!0):!1}};function ct(e){let t;for(let n=0;n<e.fn.length;n++){let r=e.fn[n],a=r.T?.U?.source;if(!(r.R&64||r.m&2&&(r.i||!(r.l&8388608))&&a!==r&&(a?.m??2)&2)&&r.R&2048){t=1,e.P||(r.R&=~i),r.Ae=!1;for(let e=r.pe;e!==null;e=e.Ge)e.i&&(e.Ae=!1);me?.(r),Tt(r)}}return e.fn.length=0,t}function lt(e){let t=ct(e);for(let t=0;t<e.ln.length;t++){let n=e.ln[t];n.T.Re!==null&&A(n)===e&&(n.T.Re=null,xt(n))}t?P.rn[1].push(()=>ut(e)):ut(e)}function ut(e){for(let t=0;t<2;t++)dt(P.rn[t],e.rn[t]),e.rn[t]=[]}function dt(e,t){for(let n=0;n<t.length;n++)e.push(t[n])}var ft=[];function pt(e,t){t.fn.push(e),e.R|=i}function mt(e){ft.push(e),P.Y||Ln()}var ht=0;function gt(){ht++}function _t(e){e.we=ht;let t=!!(e.l&512)&&e.T?.De!==void 0;for(let n=e.o;n!==null;n=n.t){let r=n.u;r.R&4&&n.Ne===r.de&&(n!==r._||!e.X)&&(r.R|=a),t&&r.l&8?r.R|=256:(Tt(r),r.R&8388608&&jt(r._parent,1))}}function vt(e){e.Ae=!0,P.enqueue(e.i,e.W??=st.q.bind(null,e))}function yt(e){return e.ue!==_&&(e.le=e.ue,e.ue=_)}function bt(e){return!(e.m&4)&&!!e.T?.Ee&&!e.T.Ve&&(e.ue=_,!0)}function xt(e){if(!e.X){e.l&=-385,yt(e);return}let t=!!(e.m&1)&&(e.ue===_||bt(e)),n=e.l&h;if(!t&&e.T&&(e.T.Te=null),e.l=t?e.l&-1048833|m:e.l&-3147137,n){let t=e.ue;e.ue=_,e.ie=M+1,dn(e,2,t)}else yt(e)&&(e.m&=-5,e.T!=null&&(e.T.Ve=!1,e.T.je=_),e.i&&e.i!==3&&vt(e));e.Ie=!1,e.R&=~r,e.T?.U??Lt(e),e.m&1||(e.m&=-5),t||e.T==null||e.T.me===null&&e.T.Le===null||st.Ce(e,!1,!0)}function St(){for(let e=0;e<ft.length;e++){let t=ft[e];t.l&2304||xt(t)}ft.length=0}var P=new st;function Ct(e){if(tt>0)return e?e():void 0;if(e){et++;try{return e()}finally{try{Ct()}finally{et--}}}if(!P.Y&&!Qe){for(;Ze;)P.flush();T()}}function wt(e,t){for(let n=0;n<e.length;n++)e[n](t)}function Tt(e){j.Fe>e.he&&(j.Fe=e.he),Dt(e,j)}function Et(e,t){let n=(e._parent?.Qe?e._parent.Ke?.he:e._parent?.he)??-1;n>=e.he&&(e.he=n+1);let r=e.he,i=t.et[r];if(i===void 0)t.et[r]=e;else{let t=i.We;t.ve=e,e.We=t,i.We=e}r>t.Et&&(t.Et=r)}function Dt(e,t){let n=e.R;n&12||(n&1?e.R=n&-4|10:(e.R=n|8,t.p&&jt(e)),n&16||Et(e,t))}function Ot(e,t){let n=e.R;n&28||(e.R=n|16,Et(e,t))}function kt(e,t){let n=e.R;if(!(n&24))return;e.R=n&-25;let r=e.he;if(e.We===e)t.et[r]=void 0;else{let n=e.ve,i=t.et[r],a=n??i;e===i?t.et[r]=n:e.We.ve=n,a.We=e.We}e.We=e,e.ve=void 0}function At(e){if(!e.p){e.p=!0;for(let t=0;t<=e.Et;t++)for(let n=e.et[t];n!==void 0;n=n.ve)n.R&8&&jt(n)}}function jt(e,t=2){let n=e.R;if(!((n&3)>=t)){e.R=n&-4|t;for(let t=e.o;t!==null;t=t.t)jt(t.u,1)}}function Mt(e,t){for(e.p=!1,e.Fe=0;e.Fe<=e.Et;e.Fe++){let n=e.et[e.Fe];for(;n!==void 0;)n.R&8?t(n):Nt(n,e),n=e.et[e.Fe]}e.Et=0}function Nt(e,t){kt(e,t);let n=e.he;for(let t=e.C;t;t=t.G){let e=t.S;e.X&&e.he>=n&&(n=e.he+1)}if(e.he!==n){e.he=n,Pt(e,n);for(let n=e.o;n!==null;n=n.t)n.u!==e._parent&&Ot(n.u,t)}}function Pt(e,t){for(let n=e.pe;n;n=n.Ge)if(n.Qe)Pt(n,t);else if(n.he<=t){let e=n.R&24;kt(n,j),n.he=t+1,e&&(e&8?Dt:Ot)(n,j),Pt(n,t+1)}}var Ft;function It(e){let t=e.S,n=e.G,r=e.t,i=e.en;return r===null?t.Ze=i:r.en=i,i===null?(t.o=r,r===null&&(t.l&4096?Ft(t):t.T?.Ye&&w(t.T.Ye),t.X&&t.l&32&&!(t.R&32)&&!(t.m&1)&&(zt?zt.push(t):Vt(t)))):i.t=r,n}function Lt(e){let t=e._,n=t===null?e.C:t.G;if(n!==null){do n=It(n);while(n!==null);t===null?e.C=null:t.G=null}}function Rt(e){e.C&&(e._=null,Lt(e))}var zt=null,Bt=e=>zt=e;function Vt(e){kt(e,j),Rt(e),E(e,!0)}var Ht=new x;function Ut(){if(Ht.size!==0){for(let e of Ht)!e.o&&e.l&32&&!(e.m&1)&&!(e.R&96)&&Vt(e);Ht.clear()}}function Wt(e,t){let n=t._;if(n!==null&&n.S===e)return;let r=null,i=t.R&4;if(i&&(r=n===null?t.C:n.G,r!==null&&r.S===e))return r.Ne=t.de,t._=r;let a=e.Ze;if(a!==null&&a.u===t&&(!i||a.Ne===t.de))return;let o=t._=e.Ze={S:e,u:t,G:r,en:a,t:null,Ne:t.de};n===null?t.C=o:n.G=o,a===null?e.o=o:a.t=o,gt()}function Gt(e,t){return!e.T?.se?.has(t)&&((L(e).se??=new x).add(t),!0)}function Kt(e,t){let n=e.T?.se;return n?.delete(t)?(n.size||(e.T.se=void 0),!0):!1}function qt(e){e.T!==null&&(e.T.Ee=null)}function Jt(e){e.T!==null&&(e.T.se=void 0)}function Yt(e,t){for(let n=e.C;n;n=n.G){let e=n.S;if(!(e.R&64)&&(e===t?e.m&1:e.T?.se?.has(t)))return!0}return!1}function Xt(e,t){L(e).fe=!0,t.source&&Gt(e,t.source),e.m&2||Zt(e,t.source,t)}function Zt(t,n,r){if(!n){t.T!==null&&(t.T.U=null);return}let i=r instanceof e&&r.source===n?r:t.T?.U;L(t).U=i instanceof e&&i.source===n?i:new e(n)}function Qt(e,t){for(let n=e.o;n!==null;n=n.t)t(n.u,n)}function $t(e,t){let n=new x,r=e=>{let i=n.has(e);t(e,i)!==!1&&!i&&(n.add(e),Qt(e,r))};Qt(e,r)}function en(e){e.X&&e.l&32&&!e.o&&!(e.R&32)&&!(e.m&1)&&(e.R&8?e.R|=d:Vt(e))}function tn(e){let t;if($t(e,(e,n)=>{!n&&!e.o&&e.l&32&&(t??=[]).push(e)}),t)for(let e of t)en(e)}function nn(e,n,r){return!(e.l&256||r&&e.R&16384&&P.Y&&!e.rr)||Me?!1:(Jt(e),e.T&&(e.T.fe=!1),(e.m&=6)&2||Zt(e),e.ue=n instanceof t?n:new t(e,n),e.l|=128|h,an(e),N(),!0)}function rn(e,t){let n=!1;$t(e,(e,r)=>{!r&&e.T?.U===t&&(Tt(e),n=!0)}),n&&N()}function an(e,t=e){Kt(e,t);let n=!1,r;if($t(e,(i,a)=>{if(a||t!==e&&Yt(i,t)||!Kt(i,t))return!1;i.ie=M;let o=i.T?.se?.values().next().value,s=i.m&2;o?s||Zt(i,o):(i.m&=-2,s||Zt(i),i.l&256&&!(t.m&1)&&Le(A(i)),i.T?.fe&&(Tt(i),n=!0),i.T!==null&&(i.T.fe=!1),!i.o&&i.l&32&&(r??=[]).push(i),Ee?.(i,e))}),r)for(let e of r)en(e);n&&N()}function on(e){return typeof e==`object`&&!!e&&typeof e.then==`function`}function sn(e){let t=e.T?.Se;t!=null&&(e.T.Se=null,t())}function cn(t,n,r,i){let a=!1,o=!1;if(typeof n==`object`&&n&&jn(()=>{a=n[Symbol.asyncIterator],o=!a&&on(n)}),!o&&!a)return t.T!==null&&(t.T.Ee=null),t.Ie=!1,n;L(t).Ee=n,t.T.ce=nt||2147483647,t.T.se=void 0;let s,c=r=>{if(t.T?.Ee!==n)return;let a=r instanceof e;a&&t.Ie?(qt(t),Xt(t,r),t.ie=M):((a||!nn(t,r))&&(dn(t,a?1:2,r),a||E(t,!1,!0)),a&&an(t),t.ie=M,a||tn(t),i?.(r,a))},l=(e,i)=>{if(t.T?.Ee!==n||t.R&2)return;let a=Te&&ft.some(e=>e.ue!==_),o=t.m&4;if(un(t),r){if(!r(e,o,c))return}else Qn(t,()=>e);t.ue===_&&(t.Ie=!1,Lt(t)),an(t),N(),(i||!a)&&Ct(),i?.()},u=()=>t.l&32&&!t.o&&!(t.m&1)?(Vt(t),!0):!1,d=(e,r)=>{let i=e[Symbol.asyncIterator](),a=!1,o=!1,d=!r,f=()=>{if(!o){o=!0;try{let e=i.return?.();on(e)&&e.then(void 0,()=>{})}catch{}}};ae(f,r),L(t).Se=f;let p=()=>{try{u()||m()}catch(e){c(e)}},m=()=>{let e,r,f=!1,h=!1,g=!0,_=i.next();if((on(_)?_:{then:e=>void e(_)}).then(r=>{if(g&&d)e=r,f=!0,r.done&&(o=!0);else if(t.T?.Ee!==n)return;else r.done?(o=!0,a?(N(),Ct()):l(void 0),u()):(a=!0,l(r.value,p))},e=>{g&&d?(r=e,h=!0):t.T?.Ee===n&&(o=!0,c(e),u())}),g=!1,h){if(o=!0,c(r),d)throw r;return!0}return f&&!e.done?(s=e.value,a=!0,m()):f&&e.done},h=m();return d=!1,a||h},f=null,p=(e,t)=>{let n=!1;if(typeof e==`object`&&e&&jn(()=>{n=e[Symbol.asyncIterator]}),!n)return!1;s=void 0;let r=d(e,t);return t||(f=r),!0};if(o){let e=!1,r=!1,i,a=!0;if(n.then(r=>{if(a)s=r,e=!0;else{try{if(t.T?.Ee===n&&!(t.R&64)&&p(r,t))return;l(r)}catch(e){c(e)}u()}},e=>{a?(i=e,r=!0):(c(e),u())}),a=!1,r)throw c(i),i;e?p(s)||(t.Ie=!1):f=!1}if(a&&p(n),f!==null){if(!f){if(t.Ie)return t.le;throw new e(I)}t.Ie=!1}return s}function ln(e,t=!1){e.T?.se&&Jt(e),e.T?.fe&&(e.T.fe=!1),e.m=t?0:e.m&4,e.T?.U&&Zt(e);let n=Tn(e);n&&n.call(e)}function un(e,t=!1){let n=e.T?.se;n&&(n.delete(e),n.size)?(e.T.fe=!1,t&&(e.m=1),Zt(e,n.values().next().value)):ln(e,t)}function dn(n,r,i){r===2&&!(i instanceof t)&&!(i instanceof e)&&(i=new t(n,i));let a=r===1&&i instanceof e&&i.source;a?(n.m&2&&(n.T.Te=n.T.U),Gt(n,a)):Jt(n),n.m=r|(r===2?n.m&12?8:0:r===1&&n.m&8?4:n.m&4),a?Zt(n,a,i):L(n).U=i;let o=Tn(n);o?o.call(n):fn(n,r,i)}function fn(t,n,r){let i=n===1&&r instanceof e&&r.source;Qt(t,(e,a)=>{e.ie=M,e.l&16384||n===1&&a.Ne!==e.de?(n!==1&&Kt(e,t)&&an(e,t),Tt(e),N()):i&&e.T?.se?.has(i)?Me===null&&(e.l&2304)==256&&P.Y&&!_e?.(e,i.ie===M)&&Le(A(e)):(i||n!==1&&(e.T?.U!==r||e.T?.se))&&(mt(e),n!==1||(e.l&2304)!=256||e.i||Le(A(e)),dn(e,n,r),e.rr?.st(n,r))})}st._e=e=>{e.i===3?(kt(e,j),e.Ae=!0,P.enqueue(2,e.Z)):e.R&32&&!(e.R&65536)?qe(e):mn(e)},st.Ce=E;var F=!1,I=null,pn;function mn(t,n=!1){gt();let r=t.i,f,p=Me,m=le&&(pn=n&&(p||pn)),g=t.l&h;if(!n){if(kt(t,j),t.T!==null&&(t.T.Ee=null,sn(t)),t.l&256){let e=A(t);e.P||t.l&524288||(t.l&8421376?e!==k&&!(t.m&4||t.l&1048576)&&(t.ue!==_&&_t(t),t.ue=_,t.l&=-257):Pe(e,_e?.(t,t.m&4)))}if(r===3||t.l&128){let e=zt;Bt(f=[]),E(t),Bt(e)}else(t.pe!==null||t.ke!==null)&&xn(t);t.l&2097152&&(t.ue=_,t.l^=h)}let v=t.m&4,y=t.m&2&&t.T?.U,b=!!(t.m&1)&&t.T?.se,x=t.T?.se?.has(t),S=!1,C=!!(t.R&8192)&&!(t.T!==null&&!t.T.Ve&&(t.m&1||t.ue!==_&&!t.T.Ht&&!(t.R&1024))),w=I;I=t,t._=null,t.de++;let T=t.R&d;t.R=4|t.R&(32|o),t.ie=M;let D=t.ue===_?t.le:t.ue,ee=t.he,te=!1,ne=!1,re=F;F=!0;try{if(t.l&64)D=t.X(D),t.T!==null&&(t.T.Ee=null),t.Ie=!1;else{let e=t.T?.Ee,n=t.X(D),r=typeof n==`object`&&!!n,i=t.T?.Ee!==e;D=i||!r?n:cn(t,n),!i&&!r&&(t.T!==null&&(t.T.Ee=null),t.Ie=!1)}t.m===0&&t.T===null||ln(t,n)}catch(n){let r=n instanceof e;if(r&&t.Ie)Xt(t,n);else if((r||!(S=nn(t,n,!0)))&&(r&&(L(t).fe=!0),dn(t,r?1:2,n),r&&x&&!t.T?.Ee&&an(t)),(r||S)&&b)for(let e of b)e!==t&&(e.R&64||!(t.T?.se?.has(e)&&(e.m&1||Yt(t,e))))&&an(t,e)}finally{if(F=re,te=(t.R&a)!==0,ne=!!(t.R&(m?p||r||!(t.m&1)?128|s:0:128)),t.R=t.R&(96|i|s|c|l|u)|(n?t.R&256:0),I=w,f)for(let e of f)en(e);t.T!==null&&(t.T.Ve=C&&!!(t.m&1))}if(t.R&64){Rt(t),qt(t);return}let ie=!!t.T?.U||S;if(!ie){let e=t.ue===_,i=e?t.le:t.ue,a=k??Ne,o=e&&v&&!r||!!t.T?.Te||!!(y&&a)||!!g||!Zn(t,i,D);if(r&&o&&!(t.R&262144&&!t.Ae&&Object.is(t.ge,D))&&e&&(t.Ae=!t.T?.U,n||P.enqueue(r,t.W??=st.q.bind(null,t),null)),!ie){if(o)(n?!(a!==null&&(ne||bn(w)?.R&128)):r&&t.ue===_)?t.le=D:(t.ue=D,y&&(t.T.Te=y),n&&(Je(t,a),t.m|=4,_e?.(t,!m&&k))),t.o!==null&&_t(t);else if(t.he!=ee)for(let e=t.o;e!==null;e=e.t)Ot(e.u,j)}if(!o&&!t.T?.U&&(y&&rn(t,y),b))for(let e of b)e!==t&&an(t,e);x&&!(t.m&5)&&an(t)}if(n&&ne&&t.m&1){let e=k??Ne;e&&!e.P&&(r&&_e?.(t)===2||Je(t,e))}t.T?.U||t.ue!==_||r&&t.Ae||(n||r===3?Lt(t):Ge(t)),(t.ue!==_||t.T!==null&&(t.T.me!==null||t.T.Le!==null)||t.m&5&&(!n||t.m&1))&&(t.l|=128,mt(t)),te&&(Tt(t),N()),T&&en(t)}function hn(e){if(!(e.R&68)){if(e.R&1)for(let t=e.C;t;t=t.G){let n=t.S;if(n.X&&hn(n),e.R&2)break}(e.R&2||e.m&1&&e.T?.U&&e.ie<M&&!e.T?.Ee)&&mn(e),e.R&=376|r|i|s|c|l|u}}function gn(e,t){let n=t?.transparent??!1,r=typeof t==`object`&&!!t&&`loadingValue`in t,i={id:re(t,n,I),l:(n?4:0)|!!t?.ownedWrite|(!I||t?.lazy?32:0)|(t?.sync?64:0)|(t?.ae?2:0)|(t?.xe??0),ye:t?.equals??kn,ke:null,A:I?.A??y,be:0,X:e,le:r?t.loadingValue:void 0,he:0,ve:void 0,We:null,C:null,_:null,de:0,o:null,Ze:null,_parent:I,Ge:null,Me:null,pe:null,R:t?.lazy?512:0,m:r?0:4,ie:M,ue:_,we:-1,Ie:r,T:null};return t?.unobserved&&(L(i).Ye=t.unobserved),Dn(i,t),i}function L(e){return e.T??={Ee:null,Se:null,U:void 0,fe:void 0,se:void 0,Ye:void 0,De:void 0,me:null,Le:null,Re:null,Ve:!1,je:_,Be:-1,ce:0,Ue:!1,I:0,Te:null}}function _n(e,t){e.R|=128,(t.m&4||e.i!==1)&&Pe(A(t),!e.i&&e.m&4||_e?.(e))}function vn(e,t){let n=we&&e.l&32768,r=le&&Me!==null;if(!(n&&Oe(e,t))&&!((!r||e.m&4&&t.m&1)&&!n&&(!(e.l&1<<23)||t.l&1024))){let i=A(t);if(r&&Me.over&&Ie(Me.over)===i&&!n)return!1;if(!(!r&&i===k&&!n||yn(e,i)))return pt(e,i),(r||n)&&he(e,t),!0}return _n(e,t),!1}function yn(e,t){return(e.m&4||e.l&1048576)&&e.l&256&&A(e)===t}function bn(e){return e!==null&&e.Qe?e.Ke:e}function xn(e){S(e);let t=L(e);t.Le=e.ke,t.me=e.pe,e.ke=null,e.pe=null,e.be=0}function Sn(e,t,n,r,i){let a=i?.transparent??!1,o={id:re(i,a,I),l:r<<23|(a?4:0)|!!i?.ownedWrite|(i?.sync?64:0)|(i?.xe??0),ye:!1,ke:null,A:I?.A??y,be:0,X:e,le:void 0,he:0,ve:void 0,We:null,C:null,_:null,de:0,o:null,Ze:null,_parent:I,Ge:null,Me:null,pe:null,R:512,m:4,ie:M,ue:_,we:-1,Ie:!1,Ae:!1,ge:void 0,qe:t,Je:n,ze:void 0,i:r,T:null};return i?.unobserved&&(L(o).Ye=i.unobserved),Dn(o,En),o}var Cn=null;function wn(e){Cn=e}function Tn(e){return e.i?Cn:null}var En={lazy:!0};function Dn(e,t){e.We=e;let n=I?.Qe?I.Ke:I;I&&D(I,e),n&&(e.he=n.he+1),ke?.(e),!t?.lazy&&mn(e,!0)}function On(e,t){let n={ye:t?.equals??kn,l:+!!t?.ownedWrite|(t?.ae?2:0),le:e,o:null,Ze:null,ie:M,ue:_,we:-1,T:null};return t?.unobserved&&(L(n).Ye=t.unobserved),n}function kn(e,t){return e===t}var An=null;function jn(e,t){let n=F;F=!1;try{return e()}finally{F=n}}var Mn=0;function Nn(e){let t=Mn;Mn=I;try{jn(e)}finally{Mn=t}}function Pn(e,t){if(e.R&512)e.R&=-513,mn(e,!0);else if(e.R&64&&e.l&32){let t=e._parent;if(t!==null){if(t.R&64){e.l&=-33;return}e.R&32||D(t,e)}mn(e,!0)}}function Fn(e,t){return!t||e.ue===_||t.l&16}var In=!1;function Ln(){In=!0}function Rn(e){return P.Y||e.ue===_||e.l&4194304?_:e.l&256?e.T.Be===M?e.T.je:_:e.le}function zn(e){let t=e.T;t.Be!==M&&(t.je=e.ue,t.Be=M,In=!0)}var Bn=[];function Vn(e){return e.R|=a,!0}function Hn(){if(In=!1,Bn.length!==0){for(let e of Bn)e.l&=~g;Bn.length=0}}function Un(e,t){e.he>=j.Fe||e.R&1?(jt(t),At(j),hn(e)):t.l&65536&&hn(e);let n=e.he;e._parent===t?e.R|=f:n>=t.he&&Pt(t,t.he=n+1)}function Wn(){return I.R&i}function Gn(e){let t=I;if(t?.Qe&&(t=t.Ke),An!==null)return An(e,t);if(typeof e.X==`function`&&Pn(e),!e.X&&e.T?.De===void 0&&(!In||e.ue===_)&&!(e.l&2048))return t&&(F&&Wt(e,t),e.l&256&&!(t.l&16)&&vn(t,e))||!t||e.ue===_||t.l&16||e.ue===e.le&&Object.is(e.ue,e.le)?e.le:(Jn(t),e.ue);let n=!1,r;if(t&&(F&&(r=Wt(e,t),e.X&&Un(e,t)),e.l&256&&!(e.l&2048)&&!(t.l&16)&&(e.m&4?_n(t,e):n=vn(t,e))),e.m&1&&!n){if(t){if(!(t.l&16||Mn!==0&&!F)||e.m&4)throw!F&&e!==t&&Wt(e,t),e.T?.U}else if(e.m&4)throw e.T?.U}if(e.X&&e.m&2){if(r&&e.ie<M&&!(e.R&32))return mn(e),Gn(e);throw!n&&e.l&2097152&&qn(e,t),e.T?.U}(n||!t)&&Kn(e);let i=qn(e,n?null:t);return!t&&typeof e.X==`function`&&e.l&32&&!(e.m&1)&&!e.o&&(Ht.add(e),N()),i}function Kn(e){if(e.T?.Te)throw e.T.Te}function qn(t,n){if(t.ue!==_&&t.m&4&&(!n||n.l&16)){if(Mn!==0){let e=bn(I);if(e&&t.l&256&&yn(e,A(t)))return t.ue}throw new e(null)}let r=n&&In?Rn(t):_;if(r!==_)return Vn(n),r;if(Fn(t,n))return t.le;if(Jn(n,t),t.l&2097152)throw t.ue;return t.ue}function Jn(e,t){t?.m&4||(e.R|=s)}function Yn(e){P.Y||e.l&4194304||(e.l|=g,Bn.push(e))}var Xn=null;function Zn(t,n,r){if(t.ye===kn)return n===r;try{return t.ye&&t.ye(n,r)}catch(n){if(!(n instanceof e))return dn(t,2,n),!0}}function Qn(e,t){Xn!==null&&Xn(e);let n=e.ue===_?e.le:e.ue;if(typeof t==`function`&&(t=t(n)),e.l&256&&Le(A(e)),!(e.m&4||e.T?.Te||!Zn(e,n,t)))return t;let r=e.ue!==_;return r?e.l&256&&!P.Y&&zn(e):mt(e),e.ue=t,I!==null&&Yn(e),e.X!==void 0&&(e.ie=M),r&&e.we===ht||(_t(e),N()),t}function $n(e,t){let n=e.l&256&&!(e.R&1024)&&A(e)!==k;if(n&&typeof t==`function`){let n=t(e.le);t=()=>n}return e.m&2&&(e.T.Te=e.T.U,dn(e,0)),t=Qn(e,t),e.l&=~h,n?(e.R=e.R&-2|2,Dt(e,j),N()):e.ue!==_&&(e.R|=r),t}function er(e,t,n){let r=I,i=F;I=e,F=!1;try{return n===void 0?t():t(n)}finally{I=r,F=i}}function tr(e,t=!0){try{return e()}finally{}}var nr=null;function rr(e,t,n,r){let i=Sn(e,t,n,r?.user?2:1,r);mn(i,!0),r?.defer?yt(i):i.ue===_&&(i.T?.Re?.P||i.i===2||r?.schedule?P.enqueue(i.i,or.bind(null,i),i.T?.Re):or(i,0))}function ir(){let e=this.m,t=this.T?.U;if(e&2){if(P.notify(this,1,0),this.i===2){this.m&2&&vt(this);return}ar(this,n(t))}else this.i===2?e&1&&this.Ae&&!t?.source?.T?.Ve&&(L(this).fe=!(this.Ae=!1)):this.i===1&&P.notify(this,3,e,t)}function ar(e,t,n){if(!P.notify(e,2,2))throw at(t),t}function or(e,r){if(!e.Ae||e.R&64||r&&be?.(e)||r&&De?.(e))return;if(e.m&2&&e.i===2){let t=n(e.T?.U);e.ge=e.le,e.Ae=!1;try{e.Je?e.Je(t,()=>{let t=e.ze;e.ze=void 0,t?.()}):console.error(t)}catch(t){ar(e,t)}return}let i=e.T?.U==null,a=e.ze;e.ze=void 0;try{a?.();let t=e.qe(e.le,e.ge);e.ze=typeof t==`function`?t:void 0}catch(n){L(e).U=new t(e,n),e.m|=2,ar(e,n)}finally{e.ge=e.le,e.Ae=!1,i&&Lt(e)}}st.q=or;function sr(e,t){let n=!1,r,i=()=>{if(!a.Ae||a.R&64||be?.(a))return;let e=ht;n=!1;try{a.Ae=!1,mn(a)}finally{}for(let t=a.C;t!==null;t=t.G){let o=t.S;if(o.ue!==_&&!(o.l&2048)&&(o.ue!==o.le||!Object.is(o.ue,o.le))){if(o.l&256)n||(n=!0,A(o).rn[1].push(r||=()=>{n&&(a.Ae=!0,i())}));else if(o.we<=e||o.X){Tt(a),N();break}}}},a=gn(()=>{let t=a.ze;a.ze=void 0,t?.();let n=tr(e);a.ze=typeof n==`function`?n:void 0},{...t,lazy:!0});a.ze=void 0,a.l=a.l&-33|16,a.Ae=!0,a.i=3,a.Z=i,Tt(a),N()}wn(ir);var cr=Symbol(0),lr=Symbol(0),R=Symbol(0),ur=Symbol(0),dr=Symbol(0),fr=null;function pr(e){return Reflect.ownKeys(e).filter(t=>Object.prototype.propertyIsEnumerable.call(e,t))}function mr(e){let t=Gn.bind(null,e);return t[b]=e,t}function hr(e,t){if(typeof e==`function`){let n=gn(e,t);return n.l&=-33,[mr(n),$n.bind(null,n)]}let n=On(e,t);return nr!==null&&nr(n),[mr(n),Qn.bind(null,n)]}function gr(e,t){return mr(gn(e,t))}function _r(e,t,n){rr(e,t,void 0,n)}function vr(e){let t=O();t&&!(t.l&16)?sr(()=>jn(e),void 0):P.enqueue(2,function t(){if(j.Et>=j.Fe)return P.enqueue(2,t);e()})}function yr(e,t,n){let r=typeof n?.keyed==`function`?n.keyed:void 0,i=t.length>1,a=t,o={H:se(),it:0,st:e,ot:[],ft:a,ht:[],ln:[],Xe:r,ct:r||n?.keyed===!1?[]:void 0,lt:i&&n?.keyed!==!1?[]:void 0,ut:n?.keyed===!1,L:n?.fallback},s=gn(Er.bind(o),void 0);return s.l&=-33,mr(s)}var br={ownedWrite:!0};function xr(e,t,n,r){let i=e.ot,a=e.it-1,o=[],s=[],c=[],l=256,u=r,d=r;for(;u<=a&&d<=n-1;){let e=i[u],r=t[d];if(e===r){let e=u;do d++;while(++u<=a&&d<n&&i[u]===t[d]);c.push(e,d-u+e,u-e);continue}let f=-1,p=Math.min(32-o.length,a-u,l);for(let e=1;e<=p;e++)if(i[u+e]===r){f=e;break}l-=f===-1?p:f;let m=-1;p=Math.min(32-s.length,n-1-d,l);for(let n=1;n<=p;n++)if(t[d+n]===e){m=n;break}if(l-=m===-1?p:m,f!==-1&&(m===-1||f<=m))for(;f-->0;)o.push(u++);else if(m!==-1)for(;m-->0;)s.push(d++);else{if(l<=0||o.length===32||s.length===32)return!1;o.push(u++),s.push(d++)}}for(;u<=a;u++){if(o.length===32)return!1;o.push(u)}for(;d<=n-1;d++){if(s.length===32)return!1;s.push(d)}return Sr(e,t,n,r,o,s,c)}function Sr(e,t,n,r,i,a,o){let s=e.ot,c,l,u;if(a.length!==0)for(u=Array(i.length),l=0;l<a.length;l++){let e=-1;for(c=0;c<i.length;c++)if(!u[c]&&s[i[c]]===t[a[l]]){e=c;break}if(e===-1)return!1;u[e]=!0,a[l]=a[l]<<6|e}for(c=0;c<i.length;c++){let e=s[i[c]];if(e===void 0)return!1;for(l=r-1;(l=s.indexOf(e,l+1))!==-1;)if(!i.includes(l))return!1}let d=e.ht,f=e.ln,p=d.slice(0,n),m=f.slice(0,n);for(let e=0;e<o.length;e+=3){let t=o[e],n=o[e+1];if(t!==n)for(let r=0;r<o[e+2];r++)p[n+r]=d[t+r],m[n+r]=f[t+r]}for(l=0;l<a.length;l++){let e=a[l]>>6,t=i[a[l]&63];p[e]=d[t],m[e]=f[t]}for(e.ht=p,e.ln=m,e.it=n,e.ot=t,c=0;c<i.length;c++)u!==void 0&&u[c]||f[i[c]].dispose();return!0}function Cr(e,t,n,r,i,a,o,s,c){let l=e.Xe,u=e.ot,d=e.ln,f=[],p=n;for(let m=n;m<=i;p++,m++){let i=l?l(t[m]):t[m];for(;p<=r&&(l?l(u[p]):u[p])!==i;)f.push(d[p++]);if(p>r)return o.fill(void 0),null;a[m]=e.ht[p],o[m-n]=d[p],s&&(s[m-n]=e.ct[p]),c&&(c[m-n]=e.lt[p])}for(;p<=r;p++)f.push(d[p]);return f}function wr(e,t,n,r,i,a,o,s,c){let l=e.ln,u=e.ct,d=e.lt,f=e.it,p=n-f,m,h;if(p>0)for(l.length=n,u&&(u.length=n),d&&(d.length=n),m=f-1,h=n-1;m>i;m--,h--)l[h]=l[m],u&&(u[h]=u[m]),d&&(d[h]=d[m]);else if(p<0){for(m=i+1,h=a+1;m<f;m++,h++)l[h]=l[m],u&&(u[h]=u[m]),d&&(d[h]=d[m]);l.length=n,u&&(u.length=n),d&&(d.length=n)}for(h=r;h<=a;h++)l[h]=o[h-r],u&&Tr(u[h]=s[h-r],t[h]),d&&Qn(d[h]=c[h-r],h);for(h=a+1;h<n;h++)u&&Tr(u[h],t[h]),d&&p!==0&&Qn(d[h],h)}var Tr=(e,t)=>e.le===t&&e.ue===_||Qn(e,t);function Er(){this.H.Ke=O();let e=this.st()||[];e[cr];let t=e.length;return er(this.H,Dr.bind(this,e,t)),this.ht}function Dr(e,t){let n=e.slice(0),r,i,a,o,s,c=this.ct?this.ut?()=>(o[a]=On(n[i],br),this.ft(mr(o[a]),i)):()=>(o[a]=On(n[i],br),s&&(s[a]=On(i,br)),this.ft(mr(o[a]),s?mr(s[a]):void 0)):this.lt?()=>{let e=n[i];return s[a]=On(i,br),this.ft(e,mr(s[a]))}:()=>{let e=n[i];return this.ft(e)};if(t===0)this.it!==0&&(this.H.dispose(!1),this.ln=[],this.ot=[],this.ht=[],this.it=0,this.ct&&=[],this.lt&&=[]),this.L&&!this.ht.length&&(this.ln[0]?.dispose(),this.ht[0]=er(this.ln[0]=se(),this.L));else if(this.it===0){let e=Array(t),l=Array(t);o=this.ct&&Array(t),s=this.lt&&Array(t);try{for(i=0;i<t;i++)a=i,e[i]=er(l[i]=se(),c)}catch(e){for(r=0;r<=i;r++)l[r]?.dispose();throw e}this.ln[0]&&this.ln[0].dispose(),this.ht=e,this.ln=l,o&&(this.ct=o),s&&(this.lt=s),this.ot=n,this.it=t}else{let e,l,u,d,f,p,m,h,g;for(e=0,l=Math.min(this.it,t);e<l&&(this.ot[e]===n[e]||this.ct&&Or(this.Xe,this.ot[e],n[e]));e++)this.ct&&Tr(this.ct[e],n[e]);for(l=this.it-1,u=t-1;l>=e&&u>=e&&(this.ot[l]===n[u]||this.ct&&Or(this.Xe,this.ot[l],n[u]));l--,u--);if(e===t&&this.it===t){this.ot=n;return}if(t<=this.it&&l-e>64&&this.ct===void 0&&this.lt===void 0){let r=e+(u-e>>1),i=n[r],a=Math.min(l,r+32),o=Math.max(e,r-32);for(;o<=a&&this.ot[o]!==i;)o++;if(o<=a&&xr(this,n,t,e))return}let _=t-this.it,v=u-e+1,y=Array(t),b=Array(v);o=this.ct?Array(v):void 0,s=this.lt?Array(v):void 0;let x=_<0?Cr(this,n,e,l,u,y,b,o,s):null;if(x!==null)x.length!==0&&(h=x);else{for(p=new Map,m=Array(v),i=u;i>=e;i--)d=n[i],f=this.Xe?this.Xe(d):d,r=p.get(f),m[i-e]=r===void 0?-1:r,p.set(f,i);for(r=e;r<=l;r++)d=this.ot[r],f=this.Xe?this.Xe(d):d,i=p.get(f),i!==void 0&&i!==-1?(y[i]=this.ht[r],b[i-e]=this.ln[r],o&&(o[i-e]=this.ct[r]),s&&(s[i-e]=this.lt[r]),i=m[i-e],p.set(f,i)):(h??=[]).push(this.ln[r]);try{for(i=e;i<=u;i++)b[i-e]===void 0&&((g??=[]).push(b[i-e]=se()),a=i-e,y[i]=er(b[i-e],c))}catch(e){if(g)for(r=0;r<g.length;r++)g[r].dispose();throw e}}for(r=0;r<e;r++)y[r]=this.ht[r];for(i=u+1;i<t;i++)y[i]=this.ht[i-_];if(wr(this,n,t,e,l,u,b,o,s),this.ht=y,this.it=t,this.ot=n,h)for(r=0;r<h.length;r++)h[r].dispose()}}function Or(e,t,n){return!e||e(t)===e(n)}function kr(e,t){if(typeof e==`function`&&!e.length){if(t?.doNotUnwrap)return e;do e=e();while(typeof e==`function`&&!e.length)}if(!t?.skipNonRendered||e!=null&&e!==!0&&e!==!1&&e!==``){if(Array.isArray(e)){let n=[];return Ar(e,n,t)?()=>{let e=[];return Ar(n,e,{...t,doNotUnwrap:!1}),e}:n}return e}}function Ar(t,n=[],r){let i=null,a=!1;for(let o=0;o<t.length;o++)try{let e=t[o];if(typeof e==`function`&&!e.length){if(r?.doNotUnwrap){n.push(e),a=!0;continue}do e=e();while(typeof e==`function`&&!e.length)}Array.isArray(e)?a=Ar(e,n,r)||a:r?.skipNonRendered&&(e==null||e===!0||e===!1||e===``)||n.push(e)}catch(t){if(!(t instanceof e))throw t;i=t}if(i)throw i;return a}function jr(){return!0}var Mr=Object.freeze({});function Nr(e,t){return t===3?(e=e())||Mr:e}var Pr=class{source;kind;hidden;table=0;keys=void 0;descs=void 0;constructor(e,t,n){this.source=e,this.kind=t,this.hidden=n}};function z(e,t){let n=e.hidden;return typeof n==`function`?n(t):n.includes(t)}function Fr(e,t){if(typeof e!=`function`&&typeof t!=`function`){let n=e.slice();for(let e=0;e<t.length;e++)n.push(t[e]);return n}return n=>(typeof e==`function`?e(n):e.includes(n))||(typeof t==`function`?t(n):t.includes(n))}function Ir(e){return Nr(e.source,e.kind)}function Lr(e){return e[ur]}function Rr(e,t){if(t===0)return Object.keys(e);if(t===2||e[R]===e){let t=e[dr];return t?.p===e?fr(t):Reflect.ownKeys(e)}return Object.keys(e)}function zr(e,t){if(t===1){if(e.kind===4)return mi(e.source,!1,e);let t=Rr(Ir(e),e.kind),n=[];for(let r=0;r<t.length;r++)z(e,t[r])||n.push(t[r]);return n}return Rr(Nr(e,t),t)}function Br(e,t,n){return t===1?z(e,n)?!1:e.kind===4?fi(e.source,n):n in Ir(e):n in Nr(e,t)}function Vr(e,t,n){return t===1?z(e,n)?void 0:e.kind===4?di(e.source,n):Ir(e)[n]:Nr(e,t)[n]}function Hr(e,t){return t===0?!0:t===1?e.kind===0||e.kind===4&&Ur(e.source):!1}function Ur(e){let t=e.sources,n=e.kinds;for(let e=0;e<t.length;e++)if(!Hr(t[e],n[e]))return!1;return!0}function Wr(e){if(!(R in e))return!0;let t=Lr(e);return t instanceof Jr?Ur(t):t!==void 0&&Hr(t,1)}function Gr(e,t=!0){return{configurable:!0,enumerable:t,get:e,set:jr}}function Kr(e,t,n,r=!1){if(t===1)return z(e,n)?void 0:Kr(e.source,e.kind,n,r);if(t===4)return pi(e,n);if(t===3)return r||n in Nr(e,t)?Gr(()=>Nr(e,t)[n]):void 0;if(t===2)return Lr(e)===void 0?r||n in e?Gr(()=>e[n]):void 0:Reflect.getOwnPropertyDescriptor(e,n);let i=Reflect.getOwnPropertyDescriptor(e,n);if(i!==void 0)return i.get!==void 0||i.set!==void 0?Gr(()=>e[n],i.enumerable):i.configurable?i:{configurable:!0,enumerable:i.enumerable,writable:!0,value:i.value}}function qr(e,t){{if(e.kind===4)return _i(e.source,e);let t=pr(Ir(e)),n=[];for(let r=0;r<t.length;r++)z(e,t[r])||n.push(t[r]);return n}}var Jr=class{sources;kinds;table=0;keys=void 0;descs=void 0;constructor(e,t){this.sources=e,this.kinds=t}};function Yr(e){return e&&R in e?e[ur]:void 0}function Xr(e){if(!e||!(R in e))return;let t=Lr(e);return t instanceof Pr?ti(t):t===void 0?void 0:Zr(t)}function Zr(e){let t=e.table;if(typeof t!=`object`){let n=e.sources,r=e.kinds;for(let t=0;t<n.length;t++)if(!Hr(n[t],r[t])){e.table=null;return}t=new Map,Qr(t,e,void 0),e.table=t}return t===null?void 0:t}function Qr(e,t,n){let r=t.sources,i=t.kinds;for(let t=0;t<r.length;t++){let a=r[t];if(i[t]===1){if(a.kind===4){n===void 0?n=[a]:n.push(a),Qr(e,a.source,n),n.pop();continue}let t=a.source,r=Reflect.ownKeys(t);for(let i=0;i<r.length;i++){let o=r[i];!z(a,o)&&!$r(n,o)&&ei(e,o,t)}}else{let t=Reflect.ownKeys(a);for(let r=0;r<t.length;r++){let i=t[r];$r(n,i)||ei(e,i,a)}}}}function $r(e,t){if(e!==void 0){for(let n=e.length-1;n>=0;n--)if(z(e[n],t))return!0}return!1}function ei(e,t,n){e.has(t)&&e.delete(t),e.set(t,n)}function ti(e){let t=e.table;if(typeof t!=`object`){let n=e.source;if(e.kind===4){if(!Ur(n)){e.table=null;return}t=new Map,Qr(t,n,[e])}else if(e.kind===0){t=new Map;let r=Reflect.ownKeys(n);for(let i=0;i<r.length;i++){let a=r[i];z(e,a)||t.set(a,n)}}else{e.table=null;return}e.table=t}return t===null?void 0:t}var ni=Object.prototype.propertyIsEnumerable;function ri(e,t){let n=e.keys;if(n===void 0){n=e.keys=[];for(let[e,r]of t)ni.call(r,e)&&n.push(e)}return n}function ii(e,t,n){let r=t.get(n);if(r===void 0)return;let i=e.descs;i===void 0&&(i=e.descs=new Map);let a=i.get(n);return a===void 0?(a=Kr(r,0,n),a===void 0?void 0:(i.set(n,a),a)):a.get===void 0?{configurable:!0,enumerable:a.enumerable,writable:a.writable,value:r[n]}:a}var ai=16;function oi(e){let t=e.table;if(typeof t==`object`)return t===null?void 0:t;if(t+1<ai)e.table=t+1;else return Zr(e)}function si(e){let t=e.table;if(typeof t==`object`)return t===null?void 0:t;if(t+1<ai)e.table=t+1;else return ti(e)}function ci(e){let t=e.table;return typeof t==`object`&&t?t:void 0}var li=Symbol();function ui(e,t){let n=ci(e);if(n!==void 0){let e=n.get(t);return e===void 0?li:e[t]}let r=e.sources,i=e.kinds;for(let e=r.length-1;e>=0;e--){let n=i[e];if(n===0){let n=r[e];if(t in n)return n[t]}else if(n===1){let n=r[e];if(z(n,t))continue;if(n.kind===4){let e=ui(n.source,t);if(e!==li)return e;continue}let i=Ir(n);if(t in i)return i[t]}else{let i=Nr(r[e],n);if(t in i)return i[t]}}return li}function di(e,t){let n=ui(e,t);return n===li?void 0:n}function fi(e,t){let n=ci(e);if(n!==void 0)return n.has(t);let r=e.sources,i=e.kinds;for(let e=r.length-1;e>=0;e--)if(Br(r[e],i[e],t))return!0;return!1}function pi(e,t){let n=ci(e);if(n!==void 0)return ii(e,n,t);let r=e.sources,i=e.kinds;for(let n=r.length-1;n>=0;n--)if(Br(r[n],i[n],t))return Kr(r[n],i[n],t,!0)??Gr(()=>di(e,t))}function mi(e,t,n){let r=[];return hi(e,n===void 0?void 0:[n],t,r,null),r}function hi(e,t,n,r,i){let a=e.sources,o=e.kinds;for(let e=0;e<a.length;e++){let s=a[e],c=o[e],l;if(c===1){if(s.kind===4){t===void 0?t=[s]:t.push(s),hi(s.source,t,n,r,i),t.pop();continue}l=s,c=s.kind,s=s.source}s=Nr(s,c);let u=n?pr(s):Rr(s,c);for(let e=0;e<u.length;e++){let n=u[e];l!==void 0&&z(l,n)||$r(t,n)||gi(r,i,n,s)}}}function gi(e,t,n,r){let i=e.indexOf(n);i!==-1&&(e.splice(i,1),t!==null&&t.splice(i,1)),e.push(n),t!==null&&t.push(r)}function _i(e,t){let n=Zr(e);if(n===void 0)return mi(e,!0,t);let r=ri(e,n);if(t===void 0)return r;let i=[];for(let e=0;e<r.length;e++)z(t,r[e])||i.push(r[e]);return i}var vi={get(e,t,n){if(typeof t==`symbol`){if(t===R)return n;if(t===ur)return e;if(t===lr||t===dr)return}let r=e.table,i;if(typeof r!=`object`){if(r+1<ai){e.table=r+1;let n=e.sources,i=e.kinds;for(let r=n.length-1;r>=0;r--){if(i[r]!==0)return di(e,t);let a=n[r][t];if(a!==void 0||t in n[r])return a}return}if(i=Zr(e),i===void 0)return di(e,t)}else if(r===null)return di(e,t);else i=r;let a=i.get(t);return a===void 0?void 0:a[t]},has(e,t){if(t===R)return!0;if(t===lr||t===ur)return!1;let n=oi(e);return n===void 0?fi(e,t):n.has(t)},set:jr,deleteProperty:jr,getOwnPropertyDescriptor(e,t){if(t===R||t===lr||t===ur)return;let n=oi(e);return n===void 0?pi(e,t):ii(e,n,t)},ownKeys(e){return _i(e)}},yi={get(e,t,n){if(t===R)return n;if(t===ur)return e;if(t!==lr&&t!==dr){if(e.kind===4){let n=si(e);if(n!==void 0){let e=n.get(t);return e===void 0?void 0:e[t]}return z(e,t)?void 0:di(e.source,t)}if(!z(e,t))return Ir(e)[t]}},has(e,t){if(t===R)return!0;if(t===lr||t===ur)return!1;if(e.kind===4){let n=si(e);return n===void 0?!z(e,t)&&fi(e.source,t):n.has(t)}return!z(e,t)&&t in Ir(e)},set:jr,deleteProperty:jr,getOwnPropertyDescriptor(e,t){if(t!==R&&t!==lr&&t!==ur){if(e.kind===4){let n=si(e);if(n!==void 0)return ii(e,n,t)}return Kr(e,1,t)}},ownKeys(e){if(e.kind===4){let t=ti(e);return t===void 0?qr(e):ri(e,t)}let t=Reflect.ownKeys(Ir(e)),n=[];for(let r=0;r<t.length;r++)z(e,t[r])||n.push(t[r]);return n}};function B(...e){if(e.length===1&&typeof e[0]!=`function`)return e[0];let t=Array(e.length),n=Array(e.length),r=0,i,a=0;for(let o=0;o<e.length;o++){let s=e[o];if(s){if(a++,i=s,typeof s==`function`)t[r]=gr(s),n[r++]=3;else if(R in s){let e=Lr(s);if(e instanceof Jr)for(let i=0;i<e.sources.length;i++)t[r]=e.sources[i],n[r++]=e.kinds[i];else e===void 0?(t[r]=s,n[r++]=2):(t[r]=e,n[r++]=1)}else t[r]=s,n[r++]=0}}if(r!==t.length&&(t.length=r,n.length=r),v)return a===1&&typeof i!=`function`?i:new Proxy(new Jr(t,n),vi);let o=Object.create(null),s=!1,c=t.length-1;for(let e=c;e>=0;e--){let n=t[e];if(!n){e===c&&c--;continue}let r=Object.getOwnPropertyNames(n);for(let t=r.length-1;t>=0;t--){let i=r[t];if(i!==`__proto__`&&i!==`constructor`&&!o[i]){s||=e!==c;let t=Object.getOwnPropertyDescriptor(n,i);o[i]=t.get?{enumerable:!0,configurable:!0,get:t.get.bind(n)}:t}}}if(!s)return t[c];let l={},u=Object.keys(o);for(let e=u.length-1;e>=0;e--){let t=u[e],n=o[t];n.get?Object.defineProperty(l,t,n):l[t]=n.value}return l}function bi(e,...t){let n=t.length===1&&typeof t[0]==`function`?t[0]:t;if(v){let t=e,r=0;if(typeof e==`function`)r=3;else if(R in e){r=2;let i=Lr(e);i instanceof Pr?(t=i.source,r=i.kind,n=Fr(i.hidden,n)):i!==void 0&&(t=i,r=4)}return new Proxy(new Pr(t,r,n),yi)}let r={},i=Object.getOwnPropertyNames(e),a=typeof n==`function`?n:n.length>4&&i.length>n.length?(e=>t=>e.has(t))(new Set(n)):e=>n.includes(e);for(let t of i)if(!a(t)){let n=Object.getOwnPropertyDescriptor(e,t);!n.get&&!n.set&&n.enumerable&&n.writable&&n.configurable?r[t]=n.value:n.get||n.set?Object.defineProperty(r,t,{enumerable:n.enumerable,configurable:!0,get:n.get&&n.get.bind(e),set:n.set&&n.set.bind(e)}):Object.defineProperty(r,t,n)}return r}var xi=!1;function Si(e){let t=gr(e,{lazy:!0}),n=gr(()=>kr(t()),{lazy:!0,sync:!0});return n.toArray=()=>{let e=n();return Array.isArray(e)?e:e==null?[]:[e]},n}var Ci={hydrating:!1,registry:void 0,done:!1},wi=(...e)=>gr(...e),V=hr,Ti=ce,Ei=_r;function H(e,t,n,r){return jn(()=>e(t||{}))}var Di=0;function Oi(){return Ci.hydrating?Ci.getNextContextId():`cl-${Di++}`}var ki=e=>{throw`Stale read from <${e}>.`};function U(e){let t=`fallback`in e?{keyed:e.keyed,fallback:()=>e.fallback}:{keyed:e.keyed},n=O(),r,i=()=>er(n,()=>yr(()=>e.each,e.children,t));return Ci.hydrating&&(r=i()),()=>(r??=i())()}function W(e){let t=e.keyed,n=gr(()=>e.when,void 0),r=t?n:gr(n,{equals:(e,t)=>!e==!t,sync:!0});return gr(()=>{let i=r();if(i){let a=e.children;return typeof a==`function`&&a.length>0?jn(t?()=>a(i):()=>a(()=>(r()||ki(`Show`),n())),xi):a}return e.fallback},{sync:!0})}function Ai(e){let t=Si(()=>e.children),n=gr(()=>{let e=t.toArray(),n=()=>void 0;for(let t=0;t<e.length;t++){let r=t,i=e[t];if(i==null)continue;let a=n,o=gr(()=>a()?void 0:i.when,void 0),s=i.keyed?o:gr(o,{equals:(e,t)=>!e==!t,sync:!0});n=()=>{let e=a();if(e)return e;let t=s();return t?[r,t,o,i]:void 0}}return n},{sync:!0});return gr(()=>{let t=n()();if(!t)return e.fallback;let[r,i,a,o]=t,s=o.children;return typeof s==`function`&&s.length>0?o.keyed?jn(()=>s(i),xi):jn(()=>s(()=>(jn(n)()?.[0]===r||ki(`Match`),a())),xi):s},{sync:!0})}function ji(e){return e}var Mi=Wn,Ni=Ci,Pi={INPUT:{value:1,defaultValue:2,checked:1,defaultChecked:2},SELECT:{value:1},OPTION:{value:1,selected:1,defaultSelected:2},TEXTAREA:{value:1,defaultValue:2},VIDEO:{muted:1,defaultMuted:2},AUDIO:{muted:1,defaultMuted:2}},Fi=new Set([`innerHTML`,`textContent`,`innerText`,`children`]),Ii=Symbol(`slot`),Li=Symbol(`index`),Ri=new Set([`beforeinput`,`click`,`dblclick`,`contextmenu`,`focusin`,`focusout`,`input`,`keydown`,`keyup`,`mousedown`,`mousemove`,`mouseout`,`mouseover`,`mouseup`,`pointerdown`,`pointermove`,`pointerout`,`pointerover`,`pointerup`,`touchend`,`touchmove`,`touchstart`]),zi={svg:`http://www.w3.org/2000/svg`,mathml:`http://www.w3.org/1998/Math/MathML`,xlink:`http://www.w3.org/1999/xlink`,xml:`http://www.w3.org/XML/1998/namespace`},Bi={transparent:!0,sync:!0},Vi={sync:!0};function G(e,t,n){Ei(e,t,n?{sync:!0,...n,transparent:!n.scope}:Bi)}function K(e){return wi(()=>e(),Vi)}function Hi(e,t,n,r){let i=n.length,a=t.length,o=i,s=0,c=0,l,u,d,f;for(;s<a&&t[s]===n[c];)s++,c++;if(s===a&&c===o)return;let p=e.moveBefore&&e.isConnected,m=r||e,h=(t,n)=>{p&&t.isConnected?e.moveBefore(t,n):e.insertBefore(t,n),(r||t[Ii])&&(t[Ii]=m)};if(!a){for(let e of n)h(e,r);return}let g=t=>t&&t.parentNode===e&&(!(t=t[Ii])||t===m),_=t=>{for(;t<i&&!g(n[t]);)t++;return n[t]||(u&&u.parentNode!==e?r||null:u)};for(u=g(f=t[a-1])?f.nextSibling:r||null;s<a||c<o;)if(t[s]===n[c])s++,c++;else{for(;a>s&&o>c&&t[a-1]===n[o-1];)a--,o--;if(a===s)for(f=_(o);c<o;)h(n[c++],f);else if(!g(f=t[s]))s++;else if(n[c]===t[a-1]&&(f===n[o-1]||!l&&f===n[c+1]&&t[s+1]===n[c+2]))do h(t[--a],f),c++;while(s<a-1&&c<o&&f===n[o-1]&&n[c]===t[a-1]);else if(c<o&&f===n[o-1]&&t[s+1]!==n[o-2]&&g(n[c])&&g(t[a-1]))h(f,_(o)),s++,o--;else{if(!l)for(l=1,d=c;d<o;)n[d][Li]=d++;if((d=f[Li])>=0&&n[d]===f){if(c<d&&d<o){let i=s,l=1;for(;++i<a&&i<o&&t[i]===n[d+l];)l++;if(l>d-c)for(;c<d;)h(n[c++],f);else{let t=n[c++];s++,p?h(t,f):e.replaceChild(t,f),(r||t[Ii])&&(t[Ii]=m)}}else s++}else f.remove(),s++}}}var Ui=`_$$`,Wi=`_$SOLID_EVENT_OWNER`,Gi=Symbol(),Ki=Object.prototype.hasOwnProperty,qi={},Ji=new Set,Yi=new Map;function Xi(e,t,n,r={}){let i;$i(t);try{Ti(a=>{i=a,r.onError&&(O()[rt]=r.onError);let o=e();t===document?G(()=>kr(o),()=>{}):Y(t,()=>o,t.firstChild?null:void 0,n,{...r.insertOptions,schedule:!0})},{id:r.renderId}),Ct()}catch(e){throw i&&i(),ea(t),e}return()=>{i(),ea(t),t.textContent=``}}function Zi(e,t,n){let r=document.createElement(`template`);r.innerHTML=e;let i=r.content.firstChild;return n===2?i.firstChild:i}function q(e,t){let n;return r=>(n||=Zi(e,r,t),t===1?document.importNode(n,!0):n.cloneNode(!0))}function Qi(e){for(let t of e)Ji.has(t)||(Ji.add(t),Yi.forEach((e,n)=>ia(t,n,e)))}function $i(e){ta(e,e)}function ea(e){na(e,e)}function ta(e,t=e){if(!e||!t)return;let n=Yi.get(e);n||Yi.set(e,n={owners:new Map,handlers:new Map}),n.owners.set(t,(n.owners.get(t)||0)+1),Ji.forEach(t=>ia(t,e,n))}function na(e,t=e){let n=Yi.get(e);if(!n)return;let r=n.owners.get(t);r>1?n.owners.set(t,r-1):n.owners.delete(t),n.owners.size||(n.handlers.forEach((t,n)=>{e.removeEventListener(n,ra,!0),e.removeEventListener(n,t)}),Yi.delete(e))}function ra(e){delete e[Wi]}function ia(e,t,n){if(n.handlers.has(e))return;let r=e=>za(e,t,n);n.handlers.set(e,r),t.addEventListener(e,ra,!0),t.addEventListener(e,r)}var aa=e=>e._$host||e.parentNode||e.host;function oa(e,t){let n=0;for(;e;){if(t.owners.has(e))return{owner:e,distance:n};n++,e=aa(e)}}function sa(e,t,n){if(Na(e))return;let r=e.nodeName;t===`value`&&r===`SELECT`?Ha(e,n):(t===`value`||t===`defaultValue`)&&(r===`INPUT`||r===`TEXTAREA`)?n==null&&/^(checkbox|radio)$/.test(e.type)?e.removeAttribute(`value`):e[t]=n??``:e[t]=n,da(e,t)}var ca=null,la=[];function ua(e,t){for(let n=0;n<e.length;n++)e[n](t)}function da(e,t){ca!==null&&e._$claimed&&la.some(e=>e.includes(t.slice(t.indexOf(`:`)+1)))&&ua(ca,e)}function fa(e,t){return ca!==null&&!e._$claimed&&(e._$claimed=!0,t===void 0?ua(ca,e):er(t,()=>ua(ca,e))),e}function J(e,t,n){if(Na(e))return;let r=t===`multiple`&&e.localName===`select`;if(n==null||n===!1)e.removeAttribute(t);else if(e.setAttribute(t,n===!0?``:n),r&&!e._$multiple){let t=e.options;for(let e=0;e<t.length;e++)t[e].defaultSelected&&(t[e].selected=!0)}r&&(e._$multiple=!0),da(e,t)}function pa(e,t,n,r){Na(e)||(r==null||r===!1?e.removeAttributeNS(t,n.indexOf(`:`)>-1?n.split(`:`).pop():n):e.setAttributeNS(t,n,r===!0?``:r),da(e,n))}function ma(e,t,n){if(typeof t==`number`&&(t=``+t),typeof n==`number`&&(n=``+n),Na(e)){e._$classes=t&&typeof t==`object`?Fa(t):void 0;return}if(t==null||t===!1){(n||e._$classes)&&(e.removeAttribute(`class`),e._$classes=void 0);return}if(typeof t==`string`){e._$classes&&=void 0,t!==n&&e.setAttribute(`class`,t);return}let r;typeof n==`string`?(r={},e.removeAttribute(`class`)):r=e._$classes||Fa(n||{}),t=Fa(t);let i=Object.keys(t),a=Object.keys(r),o,s;for(o=0,s=a.length;o<s;o++){let n=a[o];n&&n!==`undefined`&&!t[n]&&e.classList.remove(n)}for(o=0,s=i.length;o<s;o++){let n=i[o],a=!!t[n];n&&n!==`undefined`&&r[n]!==a&&a&&e.classList.add(n)}e._$classes=t}function ha(e,t,n,r){if(r){let r=Ui+t,i;Array.isArray(n)?(i=n[1],e[r]=n[0]):e[r]=n,e[`${r}Data`]=i}else{if(Array.isArray(n)){let r=n[0],i=t=>r.call(e,n[1],t);return i[Gi]=n,e.addEventListener(t,i),i}return e.addEventListener(t,n,typeof n!=`function`&&n),n}}function ga(e,t,n){if(Na(e))return;if(!t){(n||e._$styles)&&(J(e,`style`),e._$styles=void 0);return}let r=e.style;if(typeof t==`string`)return e._$styles=void 0,r.cssText=t;typeof n==`string`&&(r.cssText=``,n=void 0);let i=e._$styles;i||=e._$styles=n?{...n}:{};let a,o;for(o in i)Ki.call(t,o)&&t[o]!=null||(r.removeProperty(o),delete i[o]);for(o in t)Ki.call(t,o)&&(a=t[o],a!=null&&a!==i[o]&&(r.setProperty(o,a),i[o]=a))}function _a(e){if(typeof e!=`object`||!e)return e;if(Array.isArray(e))return e.map(_a);if(e[R]!==e)return e;let t=Reflect.ownKeys(e),n={};for(let r=0;r<t.length;r++){let i=t[r];typeof i==`string`&&(n[i]=e[i])}return n}function va(e,t,n,r,i,a){let o={},s=ca!==null&&(e.localName===`a`||e.localName===`form`)?O():void 0,c=0,l=t=>{let n=t.ref;n!==o.ref&&(typeof n==`function`||Array.isArray(n))&&Da(()=>n,e),La=c,Ma(e,t,!0,o,!0),La=0,s!==void 0&&fa(e,s)},u=e=>()=>{let t=e();return c=Mi(),t};if(Array.isArray(t))return G(u(()=>Ca({},t,void 0,r)),l),!n&&!(r!==void 0&&r(`children`))&&Y(e,()=>{for(let e=t.length-1;e>=0;e--){let n=ba(t[e]);if(n&&xa(n,`children`))return Sa(n,`children`)}}),o;if(G(u(()=>{let e=ba(t),n={},i=Xr(e);if(i!==void 0)return ya(n,i,r);if(e){let t=Yr(e);t instanceof Pr?Ta(n,t,1,r):t===void 0?Ta(n,e,R in e?2:0,r):Ca(n,t.sources,t.kinds,r)}return n}),l),!n&&!(r!==void 0&&r(`children`))){if(typeof t!=`function`&&t!=null&&Wr(t)){let n=Object.getOwnPropertyDescriptor(t,`children`);n!==void 0&&(n.get===void 0?Y(e,n.value):Y(e,()=>t.children))}else Y(e,()=>{let e=ba(t);return e&&xa(e,`children`)?Sa(e,`children`):void 0})}return o}function ya(e,t,n){for(let[r,i]of t){if(typeof r!=`string`||r===`children`||n!==void 0&&n(r))continue;let t=i[r];e[r]=r===`style`||r===`class`?_a(t):t}return e}function ba(e){return typeof e==`function`?e():e}function xa(e,t){let n=Yr(e);return n instanceof Pr?Br(n,1,t):t in e}function Sa(e,t){let n=Yr(e);return n instanceof Pr?Vr(n,1,t):e[t]}function Ca(e,t,n,r){let i=[],a=[];for(let e=0;e<t.length;e++)wa(i,a,t[e],n===void 0?3:n[e]);for(let t=0;t<i.length;t++)Ta(e,i[t],a[t],r,i,a,t+1);return e}function wa(e,t,n,r){if(r!==3){e.push(n),t.push(r);return}if(n=ba(n),!n)return;let i=Yr(n);if(i instanceof Pr)e.push(i),t.push(1);else if(i!==void 0){let n=i.sources,r=i.kinds;for(let i=0;i<n.length;i++)wa(e,t,n[i],r[i])}else e.push(n),t.push(R in n?2:0)}function Ta(e,t,n,r,i,a,o){let s=zr(t,n);outer:for(let c=0;c<s.length;c++){let l=s[c];if(typeof l!=`string`||l===`children`||r!==void 0&&r(l))continue;if(i!==void 0){for(let e=o;e<i.length;e++)if(Br(i[e],a[e],l))continue outer}let u=Vr(t,n,l);e[l]=l===`style`||l===`class`?_a(u):u}}function Ea(e,t){Array.isArray(e)?e.flat(1/0).forEach(e=>e&&e(t)):e(t)}function Da(e,t){let n=jn(e);Nn(()=>Ea(n,t))}var Oa={scope:!0},ka=null,Aa=null,ja=null;function Y(e,t,n,r,i){let a=n!==void 0;if(a&&!r&&(r=[]),ka!==null&&(r=ka.claimInitial(e,a,r)),typeof t!=`function`&&(t=Wa(t,r,a,!0),typeof t!=`function`)){Ba(e,t,r,n),ja!==null&&i&&i.host&&ja(t,i.host);return}if(a&&r.length===0){let t=document.createTextNode(``);e.insertBefore(t,n),r=[t]}let o=!1;G(()=>{ka!==null&&(r=ka.reclaimRegion(r,e,n));let s=Wa(t(),r,a,!0),c=o;return o=!0,typeof s==`function`?(G(()=>(ka!==null&&(r=ka.reclaimRegion(r,e,n)),Wa(s,r,a)),t=>{r=Ba(e,t,r,n),ja!==null&&i&&i.host&&ja(r,i.host)},c&&!(i&&i.schedule)?{...i,schedule:!0}:i),qi):s},t=>{t!==qi&&(r=Ba(e,t,r,n),ja!==null&&i&&i.host&&ja(r,i.host))},t.$s?i?{...i,scope:!0}:Oa:i)}function Ma(e,t,n,r={},i=!1){let a=e.nodeName;t||={};for(let n in r)if(!(n in t)){if(n===`children`)continue;r[n]=Ra(e,n,null,r[n],i,a)}for(let o in t)o===`children`?n||Ba(e,Wa(t.children,void 0,!1)):r[o]=Ra(e,o,t[o],r[o],i,a)}function Na(e){return!Ni.hydrating||Ni.isClaiming&&!Ni.isClaiming()?!1:!e||e.isConnected?!0:Pa!==null&&Pa.claimed(e)}var Pa=null;function Fa(e){if(Array.isArray(e)){let t={};Ia(e,t),e=t}if(e&&typeof e==`object`){let t={},n=Object.keys(e);for(let r=0,i=n.length;r<i;r++){let i=n[r];if(!e[i])continue;let a=i.trim().split(/\\s+/);for(let e=0,n=a.length;e<n;e++)a[e]&&(t[a[e]]=!0)}return t}return e}function Ia(e,t){for(let n=0,r=e.length;n<r;n++){let r=e[n];Array.isArray(r)?Ia(r,t):typeof r==`object`&&r?Object.assign(t,r):typeof r!=`boolean`&&(r||r===0)&&(t[r]=!0)}}var La=0;function Ra(e,t,n,r,i,a){if(t===`style`)return ga(e,n,r),n;if(t===`class`)return ma(e,n,r),n;if(n===r&&(La||Pi[a]?.[t]!==1))return r;if(t===`ref`)return!i&&n&&Da(()=>n,e),n;let o,s=t.indexOf(`:`)>-1;if(!s&&t.startsWith(`on`)&&(o=t.charCodeAt(2))>64&&o<91){let i=t.slice(2).toLowerCase(),a=Ri.has(i);if(!a&&r){if(Array.isArray(n)&&typeof r==`function`&&r[Gi]===n)return r;e.removeEventListener(i,r,typeof r!=`function`&&r)}if(a||n){let t=ha(e,i,n,a);if(a&&Qi([i]),!a)return t}}else if(s&&t.slice(0,5)===`prop:`||Fi.has(t)||Pi[a]?.[t]){if(s)t=t.slice(5);else if(Na(e))return n;t===`value`&&a===`SELECT`?Ha(e,n):(t===`value`||t===`defaultValue`)&&(a===`INPUT`||a===`TEXTAREA`)?n==null&&/^(checkbox|radio)$/.test(e.type)?e.removeAttribute(`value`):e[t]=n??``:e[t]=n,da(e,t)}else{let r=s&&zi[t.split(`:`)[0]];r?pa(e,r,t,n):J(e,t,n)}return n}function za(e,t,n){if(ka!==null&&ka.dedupEvent(e))return;let r=e[Wi],i;if(r){if(r===!0||r===t||!t.contains(r))return;i=r}let a=n.owners.size===1&&n.owners.has(t)?t:oa(e.target,n)?.owner;if(!a||a===i)return;e[Wi]=a;let o=i||e.target,s=Ui+e.type,c=(t,n)=>Object.defineProperty(e,t,{configurable:!0,value:n}),l=()=>{let t=o[s];if(t&&!o.disabled){c(`currentTarget`,o);let n=o[`${s}Data`];if(n===void 0?typeof t==`function`?t.call(o,e):t.handleEvent(e):t.call(o,n,e),e.cancelBubble)return}return o.host&&typeof o.host!=`string`&&!o.host._$host&&o.contains(e.target)&&c(`target`,o.host),!0},u=()=>o===a||o.parentNode===a,d=()=>{for(;o&&l()&&!u();)o=aa(o)};if(i)i===e.target&&(o=aa(i)),o&&o!==a&&d();else if(e.composedPath){let t=e.composedPath();if(t.length){c(`target`,t[0]);for(let e=0;e<t.length&&(o=t[e],l());e++){if(o._$host){o=o._$host,d();break}if(u())break}}else d()}else d();delete e.target,delete e.currentTarget}function Ba(e,t,n,r){if(ka!==null&&Na(e)){if(t&&t!==n){let e=Array.isArray(t);for(let r of e?t:[t])if(r&&r.nodeType){if(!Na(r))return n}else if(e&&(typeof r==`string`||typeof r==`number`))return n}return t}if(t===n)return t;if(ka!==null&&Ni.hydrating&&t&&t.length!==0){let r=[].concat(n??[]);if([].concat(t).every(t=>(t===r[0]&&r.shift(),t?.parentNode===e))&&!r.length)return t}let i=typeof t;if(i===`string`||i===`number`){let r=typeof n;r===`string`||r===`number`?e.firstChild.data=t:Ga(e,n)?e.textContent=t:(Ka(e,n),e.insertBefore(document.createTextNode(t),e.firstChild))}else if(t===void 0)qa(e,n,r);else if(t.nodeType)Array.isArray(n)?qa(e,n,r??null,t):n!=null&&n.nodeType?n.parentNode===e?e.replaceChild(t,n):e.appendChild(t):n!=null&&e.firstChild?e.replaceChild(t,e.firstChild):e.appendChild(t),(r||t[Ii])&&(t[Ii]=r||e);else if(Array.isArray(t)){let i=Array.isArray(n);for(let e=0,r=t.length;e<r;e++){let r=t[e],a=typeof r;if(a===`string`||a===`number`){let a=i?n[e]:void 0;if(a&&a.nodeType===3){let n=a._$d;n!==r&&(n!==void 0||a.data!==``+r)&&(a.data=a._$d=r),t[e]=a}else t[e]=document.createTextNode(r)}}t.length===0?qa(e,n,r):i?Hi(e,n,t,r):(n!=null&&qa(e,n),Hi(e,[],t))}return Aa&&Aa(e),t}function Va(e){(e=e.currentTarget||e)._$v=null,e.removeEventListener(`change`,Va,!0)}function Ha(e,t){let n=e._$v&&e._$v.map;if(t!=null&&t.map?n||e.addEventListener(`change`,Va,!0):n&&e.removeEventListener(`change`,Va,!0),t==null)return e._$v=null,queueMicrotask(()=>e.value=t)||(e.value=t);e._$v=t,(Aa||=Ua)(e),queueMicrotask(()=>Aa(e))}function Ua(e){e&&e._$v==null&&(e=e.parentNode);let t=e&&e._$v;if(t!=null){if(t.map){let n=[...e.options];for(let e=0;e<n.length;e++)n[e].selected=t.some(t=>t==n[e].value);t.every(e=>n.some(t=>t.value==e))&&Va(e)}else e.value=t,e.selectedIndex>-1&&e.value==t&&(e._$v=null)}}function Wa(e,t,n,r){if(e=kr(e,{skipNonRendered:!0,doNotUnwrap:r}),r&&typeof e==`function`)return e;if(n&&!Array.isArray(e)&&(e=[e??``]),ka!==null&&Ni.hydrating&&Array.isArray(e))for(let n=0,r=e.length;n<r;n++){let r=e[n],i=t&&t[n],a=typeof r;(a===`string`||a===`number`)&&i&&i.nodeType===3&&Na(i)&&(e[n]=i)}return e}function Ga(e,t){if(t==null)return!0;if(Array.isArray(t))return t.length?e.firstChild===t[0]&&e.lastChild===t[t.length-1]:e.firstChild===null;if(t===``)return e.firstChild===null;if(t.nodeType)return e.firstChild===t&&e.lastChild===t;let n=e.firstChild;return n!==null&&n.nodeType===3&&e.lastChild===n}function Ka(e,t){if(Array.isArray(t))for(let n=0;n<t.length;n++){let r=t[n];r.parentNode===e&&r.remove()}else if(t.nodeType)t.parentNode===e&&t.remove();else{let t=e.firstChild;t&&t.nodeType===3&&t.remove()}}function qa(e,t,n,r){if(n===void 0)return Ga(e,t)?e.textContent=``:Ka(e,t);if(t.length){let i=!1;for(let a=t.length-1;a>=0;a--){let o=t[a];if(r!==o){let t=o[Ii],s=o.parentNode===e&&(!t||t===(n||e));r&&!i&&!a?s?e.replaceChild(r,o):e.insertBefore(r,n):s&&o.remove()}else i=!0}}else r&&e.insertBefore(r,n);r&&(n||r[Ii])&&(r[Ii]=n||e)}var Ja=q(`<div>`);function Ya(e){var t=Ja();return Y(t,()=>e.children),G(()=>({e:`plz-theme ${e.class??``}`,t:e.accent??`green`,a:e.mode??`dark`,o:e.shape??`square`}),({e,t:n,a:r,o:i},a)=>{ma(t,e,a?.e),n!==a?.t&&J(t,`data-plz-accent`,n),r!==a?.a&&J(t,`data-plz-mode`,r),i!==a?.o&&J(t,`data-plz-shape`,i)}),t}var Xa=q(`<button>`);function X(e){let t=e,n=bi(e,`variant`,`accent`,`size`,`class`,`children`);var r=Xa();return va(r,[n,{get class(){return`plz-button plz-button--${t.variant??`solid`} plz-button--${t.size??`md`} ${t.class??``}`},get"data-plz-accent"(){return t.accent}}],!0),Y(r,()=>t.children),r}var Za=q(`<a>`);function Qa(e){let t=e,n=bi(e,`variant`,`accent`,`size`,`class`,`children`);var r=Za();return va(r,[n,{get class(){return`plz-button plz-button--${t.variant??`solid`} plz-button--${t.size??`md`} ${t.class??``}`},get"data-plz-accent"(){return t.accent}}],!0),Y(r,()=>t.children),r}var $a=/^[a-z][a-z0-9]{0,30}$/,eo=/^[a-z][a-z0-9_]{0,62}$/,to=/^[\\x21-\\x3F\\x41-\\x7E]{1,128}$/,no=/^[a-z][a-z0-9_]{0,30}$/,ro=/^@[a-z][a-z0-9_]{0,62}$/,io=`/healthz`,ao=`/panel/auth/login`,oo=`/panel/auth/logout`,so=`/panel/api/session`,co=`/panel/api/state`,lo=`/panel/api/changes`,uo=`/panel/api/deploys`,fo=`/panel/api/pulls/`,po=`X-Switch-Panel`,mo={"app.title":`Switch`,"app.loading":`Loading\u2026`,"nav.language":`Language`,"nav.signOut":`Sign out`,"nav.signedInAs":`Signed in as {login}`,"auth.title":`Feature flags`,"auth.lead":`Sign in with GitHub to change the flags of {repository}.`,"auth.signIn":`Sign in with GitHub`,"auth.failed":`Sign-in failed. Try again.`,"auth.expired":`Your session ended. Sign in again.`,"auth.notConfigured":`The panel is not configured on this server yet.`,"state.loadFailed":`Could not load the flags. {detail}`,"state.retry":`Try again`,"state.reload":`Reload`,"state.empty":`No flags yet.`,"state.noProjects":`A project holds the flags of one app. Creating one opens a pull request.`,"state.readOnly":`You can view the flags but not change them: your GitHub account has no write access to this repository.`,"state.invalidFile":`{file} is invalid and cannot be shown: {problems}`,"project.new":`New project`,"flag.new":`New flag`,"flag.edit":`Edit flag`,"flag.delete":`Delete`,"flag.on":`On`,"flag.off":`Off`,"flag.rollout":`{percent}% of users`,"flag.allow":`{count} always on (edit in YAML)`,"flag.deny":`{count} always off (edit in YAML)`,"flag.change":`Change`,"env.direct":`Direct commit`,"env.pullRequest":`Pull request`,"change.title":`Change {flag} in {environment}`,"change.rollout":`Rollout (0 to 100)`,"change.summary":`{project}/{environment}/{flag}: {from} \u2192 {to}`,"change.route":`How to apply this change`,"change.routeDirect":`Commit to main`,"change.routePullRequest":`Open a pull request`,"change.routeEmergency":`Emergency off`,"change.cancel":`Cancel`,"change.noChange":`Nothing to change.`,"change.invalidRollout":`Enter a whole number from 0 to 100.`,"create.flagTitle":`New flag in {project}`,"create.name":`Name`,"create.nameHint":`Lowercase letters, digits and underscores, starting with a letter.`,"create.nameInvalid":`Use lowercase letters, digits and underscores, starting with a letter (up to 63 characters).`,"create.description":`Description`,"create.descriptionInvalid":`Write a description of 1 to 300 characters.`,"create.initial":`Initial state`,"create.submit":`Create flag`,"create.projectTitle":`New project`,"create.projectName":`Project name`,"create.projectHint":`Lowercase letters and digits, starting with a letter.`,"create.projectInvalid":`Use lowercase letters and digits, starting with a letter (up to 31 characters).`,"create.projectSubmit":`Open pull request`,"describe.title":`Edit {flag}`,"describe.submit":`Save`,"delete.title":`Delete {flag}`,"delete.blocked":`This flag is on in {environments}. Turn it off everywhere before deleting it.`,"delete.warn":`This removes the flag and its configuration from {project}. Type its name to confirm.`,"delete.typeName":`Type {flag} to confirm`,"delete.submit":`Delete flag`,"fallback.title":`The main branch is protected`,"fallback.body":`GitHub does not allow a direct commit to main. Open a pull request with this change instead?`,"fallback.submit":`Open pull request`,"workflow.notUpdated":"The flag was saved, but the toggle workflow options were not updated. Run `switch workflows toggle --write` to update them.","conflict.message":`The flags changed since you opened the page. They were reloaded; review and try again.`,"error.forbidden":`You are not allowed to do this.`,"error.invalid":`The change is not valid: {problems}`,"error.upstream":`GitHub did not answer. Try again in a moment.`,"error.generic":`Something went wrong. Try again.`,"error.notFound":`Not found. The flags may have changed; reload and try again.`,"status.committing":`Committing\u2026`,"status.committed":`Committed {sha}.`,"status.waitingDeploy":`Waiting for the deploy to start\u2026`,"status.deploying":`Deploying\u2026`,"status.propagating":`Deployed. Waiting for the new version to go live\u2026`,"status.live":`Live.`,"status.failed":`The deploy failed.`,"status.timeout":`The deploy is taking longer than expected.`,"status.pullRequest":`Pull request #{number} opened.`,"status.viewRun":`View deploy`,"status.viewPullRequest":`View pull request`,"status.dismiss":`Dismiss`,"pr.title":`Open pull requests`,"pr.none":`No open pull requests.`,"pr.by":`by {author}`,"nav.readOnly":`Read only`,"auth.heading":`Sign in to Switch`,"auth.note":`Your GitHub permissions on the repository decide what you can change. Every change is a commit or pull request in your name.`,"dialog.close":`Close`,"aside.label":`Repository activity`,"state.readOnlyTitle":`Read only`,"state.invalidTitle":`Some flags files have problems`,"state.loadErrorTitle":`Could not load the flags`,"state.noProjectsTitle":`No projects yet`,"conflict.title":`Flags reloaded`,"error.title":`Something went wrong`,"flags.one":`{count} flag`,"flags.other":`{count} flags`,"project.flagsOf":`{count} of {total} flags`,"toolbar.search":`Search flags`,"toolbar.searchPlaceholder":`Search by name or description`,"toolbar.project":`Project`,"toolbar.allProjects":`All projects`,"toolbar.onInProd":`On in prod`,"toolbar.partial":`Partial rollout`,"toolbar.noResults":`No flags match these filters.`,"toolbar.clear":`Clear filters`,"table.flag":`Flag`,"flag.actions":`Actions for {flag}`,"chip.allow":`{count} allow`,"chip.deny":`{count} deny`,"rev.title":`Revision`,"rev.showing":`Showing main at`,"rev.live":`Live`,"rev.same":`(same as shown)`,"rev.behind":`(behind main)`,"rev.unknown":`Unavailable`,"status.stepCommit":`Commit`,"status.stepDeploy":`Deploy`,"status.stepLive":`Live`,"status.stepsLabel":`Progress`,"status.done":`(done)`,"status.inProgress":`(in progress)`,"status.failedStep":`(failed)`,"change.state":`State`,"change.rolloutHint":`Share of users who get the flag when it is on. Allow and deny keys still apply.`,"change.confirmDirect":`Commit to main`,"change.confirmPullRequest":`Open pull request`,"change.confirmEmergency":`Turn off now`,"change.routeDirectDetail":`Goes live after the deploy, in about a minute.`,"change.routePullRequestDetail":`Goes live once someone merges it.`,"change.routeEmergencyDetail":`Skips review and commits straight to main. Use only to stop a problem in {environment}.`,"change.noChangeDetail":`This is already the current state on main.`,"create.projectNotice":`New projects always go through a pull request`,"fallback.untouched":`Nothing was changed yet.`,"pr.actionsFor":`Actions for pull request #{number}`,"pr.accept":`Accept`,"pr.discard":`Discard`,"pr.update":`Update with main`,"pr.conflicting":`Conflicts with main`,"pull.acceptTitle":`Accept pull request #{number}`,"pull.discardTitle":`Discard pull request #{number}`,"pull.updateTitle":`Update pull request #{number} with main`,"pull.loading":`Checking what it changes\u2026`,"pull.loadFailed":`Could not check this pull request. Close this window and try again.`,"pull.environments":`It changes the flags in: {environments}.`,"pull.discardEnvironments":`It would have changed the flags in: {environments}.`,"pull.noEnvironments":`It changes the state of no flag.`,"pull.productionTitle":`This affects production`,"pull.productionBody":`{environments} will change as soon as the deploy finishes.`,"pull.willUpdate":`It conflicts with main. Accepting first updates it on top of main, which works when the changes do not touch the same flag.`,"pull.acceptBody":`The pull request is merged into main with your GitHub account and then deployed.`,"pull.discardBody":`The pull request is closed and its branch deleted. Nothing is applied.`,"pull.updateBody":`The branch is rewritten on top of the current main, keeping this change. If main changed the same flag, it is refused.`,"pull.acceptSubmit":`Accept and merge`,"pull.discardSubmit":`Discard pull request`,"pull.updateSubmit":`Update branch`,"status.discarded":`Pull request #{number} discarded.`,"status.updated":`Pull request #{number} updated with main.`,"error.pullConflict":`This pull request cannot be combined with main: {problems} Discard it and make the change again.`,"error.protected":`The main branch needs an approval before this can be merged. Approve and merge it on GitHub.`,"flag.segmentAllow":`Segment {name}: always on (edit in YAML)`,"flag.segmentDeny":`Segment {name}: always off (edit in YAML)`,"lifetime.label":`Lifetime`,"lifetime.none":`Not set`,"lifetime.temporary":`Temporary`,"lifetime.permanent":`Permanent`,"lifetime.expires":`Expires on`,"lifetime.expiresHint":`Optional. Switch warns once this date (UTC) has passed.`,"lifetime.expiresInvalid":`Pick a real date.`,"badge.temporary":`Temporary`,"badge.temporaryUntil":`Temporary until {date}`,"badge.permanent":`Permanent`,"badge.expired":`Expired`,"badge.readyToRemove":`Ready to remove`,"toolbar.expired":`Expired`,"toolbar.readyToRemove":`Ready to remove`,"segments.title":`Segments (edit in YAML)`,"segments.unused":`not used`,"keys.one":`{count} key`,"keys.other":`{count} keys`,"type.string":`Text`,"type.number":`Number`,"type.json":`JSON (read only)`,"variant.off":`off`,"variant.rule":`What it serves`,"variant.serve":`One variant`,"variant.split":`Split by percentage`,"variant.serveSelect":`Variant served`,"variant.weight":`Share of {variant}`,"variant.weightsHint":`Whole numbers from 0 to 100 that add up to 100. Without a key, a split serves the off variant.`,"variant.weightsInvalid":`The shares must be whole numbers from 0 to 100 that add up to 100 (now {total}).`,"variant.targets":`Targets`,"variant.targetsFor":`Keys that always get {variant}`,"variant.targetsHint":`Keys or @segments, separated by spaces or commas. A key can be under one variant only.`,"variant.targetsInvalid":`{entry} is not a key (1 to 128 characters) or a @segment.`,"variant.targetsDuplicate":`{key} is listed under more than one variant.`,"flag.variantRule":`Serves {rule} (edit)`,"flag.targets":`{count} keys always get a fixed variant`,"chip.targets":`{count} targeted`,"create.type":`Type`,"create.typeBoolean":`On or off`,"create.typeString":`Text`,"create.typeNumber":`Number`,"create.variants":`Variants`,"create.variantName":`Variant {n}: name`,"create.variantValue":`Variant {n}: value`,"create.addVariant":`Add variant`,"create.removeVariant":`Remove variant {n}`,"create.off":`Variant served when the flag is off`,"create.variantsHint":`2 to 20 variants. Names use lowercase letters, digits and underscores. JSON values are written in YAML.`,"create.variantsInvalid":`Give 2 to 20 variants with different names (lowercase letters, digits, underscores) and valid values.`},ho={"app.title":`Switch`,"app.loading":`Cargando\u2026`,"nav.language":`Idioma`,"nav.signOut":`Salir`,"nav.signedInAs":`Sesi\xF3n de {login}`,"auth.title":`Feature flags`,"auth.lead":`Inicia sesi\xF3n con GitHub para cambiar las flags de {repository}.`,"auth.signIn":`Iniciar sesi\xF3n con GitHub`,"auth.failed":`No se pudo iniciar sesi\xF3n. Int\xE9ntalo de nuevo.`,"auth.expired":`Tu sesi\xF3n termin\xF3. Inicia sesi\xF3n de nuevo.`,"auth.notConfigured":`El panel a\xFAn no est\xE1 configurado en este servidor.`,"state.loadFailed":`No se pudieron cargar las flags. {detail}`,"state.retry":`Reintentar`,"state.reload":`Recargar`,"state.empty":`A\xFAn no hay flags.`,"state.noProjects":`Un proyecto re\xFAne las flags de una app. Crear uno abre un pull request.`,"state.readOnly":`Puedes ver las flags pero no cambiarlas: tu cuenta de GitHub no tiene acceso de escritura a este repositorio.`,"state.invalidFile":`{file} no es v\xE1lido y no se puede mostrar: {problems}`,"project.new":`Nuevo proyecto`,"flag.new":`Nueva flag`,"flag.edit":`Editar flag`,"flag.delete":`Eliminar`,"flag.on":`Activada`,"flag.off":`Desactivada`,"flag.rollout":`{percent}% de los usuarios`,"flag.allow":`{count} siempre activos (editar en YAML)`,"flag.deny":`{count} siempre inactivos (editar en YAML)`,"flag.change":`Cambiar`,"env.direct":`Commit directo`,"env.pullRequest":`Pull request`,"change.title":`Cambiar {flag} en {environment}`,"change.rollout":`Rollout (0 a 100)`,"change.summary":`{project}/{environment}/{flag}: {from} \u2192 {to}`,"change.route":`C\xF3mo aplicar este cambio`,"change.routeDirect":`Commit en main`,"change.routePullRequest":`Abrir un pull request`,"change.routeEmergency":`Apagado de emergencia`,"change.cancel":`Cancelar`,"change.noChange":`No hay nada que cambiar.`,"change.invalidRollout":`Escribe un n\xFAmero entero de 0 a 100.`,"create.flagTitle":`Nueva flag en {project}`,"create.name":`Nombre`,"create.nameHint":`Letras min\xFAsculas, n\xFAmeros y guiones bajos, empezando por una letra.`,"create.nameInvalid":`Usa letras min\xFAsculas, n\xFAmeros y guiones bajos, empezando por una letra (hasta 63 caracteres).`,"create.description":`Descripci\xF3n`,"create.descriptionInvalid":`Escribe una descripci\xF3n de 1 a 300 caracteres.`,"create.initial":`Estado inicial`,"create.submit":`Crear flag`,"create.projectTitle":`Nuevo proyecto`,"create.projectName":`Nombre del proyecto`,"create.projectHint":`Letras min\xFAsculas y n\xFAmeros, empezando por una letra.`,"create.projectInvalid":`Usa letras min\xFAsculas y n\xFAmeros, empezando por una letra (hasta 31 caracteres).`,"create.projectSubmit":`Abrir pull request`,"describe.title":`Editar {flag}`,"describe.submit":`Guardar`,"delete.title":`Eliminar {flag}`,"delete.blocked":`Esta flag est\xE1 activada en {environments}. Desact\xEDvala en todos los entornos antes de eliminarla.`,"delete.warn":`Esto elimina la flag y su configuraci\xF3n de {project}. Escribe su nombre para confirmar.`,"delete.typeName":`Escribe {flag} para confirmar`,"delete.submit":`Eliminar flag`,"fallback.title":`La rama main est\xE1 protegida`,"fallback.body":`GitHub no permite un commit directo en main. \xBFAbrir un pull request con este cambio?`,"fallback.submit":`Abrir pull request`,"workflow.notUpdated":"La flag se guard\xF3, pero las opciones del workflow de toggle no se actualizaron. Ejecuta `switch workflows toggle --write` para actualizarlas.","conflict.message":`Las flags cambiaron desde que abriste la p\xE1gina. Se recargaron; revisa e int\xE9ntalo de nuevo.`,"error.forbidden":`No tienes permiso para hacer esto.`,"error.invalid":`El cambio no es v\xE1lido: {problems}`,"error.upstream":`GitHub no respondi\xF3. Int\xE9ntalo en un momento.`,"error.generic":`Algo sali\xF3 mal. Int\xE9ntalo de nuevo.`,"error.notFound":`No encontrado. Puede que las flags hayan cambiado; recarga e int\xE9ntalo de nuevo.`,"status.committing":`Haciendo commit\u2026`,"status.committed":`Commit {sha} hecho.`,"status.waitingDeploy":`Esperando que empiece el deploy\u2026`,"status.deploying":`Desplegando\u2026`,"status.propagating":`Deploy terminado. Esperando que la nueva versi\xF3n est\xE9 activa\u2026`,"status.live":`En vivo.`,"status.failed":`El deploy fall\xF3.`,"status.timeout":`El deploy tarda m\xE1s de lo esperado.`,"status.pullRequest":`Pull request #{number} abierto.`,"status.viewRun":`Ver deploy`,"status.viewPullRequest":`Ver pull request`,"status.dismiss":`Descartar`,"pr.title":`Pull requests abiertos`,"pr.none":`No hay pull requests abiertos.`,"pr.by":`por {author}`,"nav.readOnly":`Solo lectura`,"auth.heading":`Iniciar sesi\xF3n en Switch`,"auth.note":`Tus permisos de GitHub sobre el repositorio deciden qu\xE9 puedes cambiar. Cada cambio es un commit o un pull request a tu nombre.`,"dialog.close":`Cerrar`,"aside.label":`Actividad del repositorio`,"state.readOnlyTitle":`Solo lectura`,"state.invalidTitle":`Algunos archivos de flags tienen problemas`,"state.loadErrorTitle":`No se pudieron cargar las flags`,"state.noProjectsTitle":`A\xFAn no hay proyectos`,"conflict.title":`Flags recargadas`,"error.title":`Algo sali\xF3 mal`,"flags.one":`{count} flag`,"flags.other":`{count} flags`,"project.flagsOf":`{count} de {total} flags`,"toolbar.search":`Buscar flags`,"toolbar.searchPlaceholder":`Buscar por nombre o descripci\xF3n`,"toolbar.project":`Proyecto`,"toolbar.allProjects":`Todos los proyectos`,"toolbar.onInProd":`Activas en prod`,"toolbar.partial":`Rollout parcial`,"toolbar.noResults":`Ninguna flag coincide con estos filtros.`,"toolbar.clear":`Borrar filtros`,"table.flag":`Flag`,"flag.actions":`Acciones de {flag}`,"chip.allow":`{count} allow`,"chip.deny":`{count} deny`,"rev.title":`Revisi\xF3n`,"rev.showing":`Mostrando main en`,"rev.live":`En vivo`,"rev.same":`(igual a la mostrada)`,"rev.behind":`(detr\xE1s de main)`,"rev.unknown":`No disponible`,"status.stepCommit":`Commit`,"status.stepDeploy":`Deploy`,"status.stepLive":`En vivo`,"status.stepsLabel":`Progreso`,"status.done":`(listo)`,"status.inProgress":`(en curso)`,"status.failedStep":`(fall\xF3)`,"change.state":`Estado`,"change.rolloutHint":`Parte de los usuarios que reciben la flag cuando est\xE1 activada. Las claves allow y deny siguen aplic\xE1ndose.`,"change.confirmDirect":`Commit en main`,"change.confirmPullRequest":`Abrir pull request`,"change.confirmEmergency":`Apagar ahora`,"change.routeDirectDetail":`Sale en vivo despu\xE9s del deploy, en cerca de un minuto.`,"change.routePullRequestDetail":`Sale en vivo cuando alguien haga el merge.`,"change.routeEmergencyDetail":`Se salta la revisi\xF3n y hace commit directo en main. \xDAsalo solo para frenar un problema en {environment}.`,"change.noChangeDetail":`Este ya es el estado actual en main.`,"create.projectNotice":`Los proyectos nuevos siempre pasan por un pull request`,"fallback.untouched":`Todav\xEDa no se cambi\xF3 nada.`,"pr.actionsFor":`Acciones del pull request #{number}`,"pr.accept":`Aceptar`,"pr.discard":`Descartar`,"pr.update":`Actualizar con main`,"pr.conflicting":`Conflicto con main`,"pull.acceptTitle":`Aceptar el pull request #{number}`,"pull.discardTitle":`Descartar el pull request #{number}`,"pull.updateTitle":`Actualizar el pull request #{number} con main`,"pull.loading":`Comprobando qu\xE9 cambia\u2026`,"pull.loadFailed":`No se pudo comprobar este pull request. Cierra esta ventana e int\xE9ntalo de nuevo.`,"pull.environments":`Cambia las flags en: {environments}.`,"pull.discardEnvironments":`Habr\xEDa cambiado las flags en: {environments}.`,"pull.noEnvironments":`No cambia el estado de ninguna flag.`,"pull.productionTitle":`Esto afecta a producci\xF3n`,"pull.productionBody":`{environments} cambia en cuanto termine el despliegue.`,"pull.willUpdate":`Tiene conflicto con main. Al aceptarlo se actualiza antes sobre main, lo que funciona si los cambios no tocan la misma flag.`,"pull.acceptBody":`El pull request se fusiona en main con tu cuenta de GitHub y luego se despliega.`,"pull.discardBody":`El pull request se cierra y su rama se borra. No se aplica nada.`,"pull.updateBody":`La rama se reescribe sobre la main actual, conservando este cambio. Si main cambi\xF3 la misma flag, se rechaza.`,"pull.acceptSubmit":`Aceptar y fusionar`,"pull.discardSubmit":`Descartar pull request`,"pull.updateSubmit":`Actualizar rama`,"status.discarded":`Pull request #{number} descartado.`,"status.updated":`Pull request #{number} actualizado con main.`,"error.pullConflict":`Este pull request no se puede combinar con main: {problems} Desc\xE1rtalo y haz el cambio de nuevo.`,"error.protected":`La rama main necesita una aprobaci\xF3n antes de fusionar. Apru\xE9balo y fusi\xF3nalo en GitHub.`,"flag.segmentAllow":`Segmento {name}: siempre activo (editar en YAML)`,"flag.segmentDeny":`Segmento {name}: siempre inactivo (editar en YAML)`,"lifetime.label":`Duraci\xF3n`,"lifetime.none":`Sin definir`,"lifetime.temporary":`Temporal`,"lifetime.permanent":`Permanente`,"lifetime.expires":`Expira el`,"lifetime.expiresHint":`Opcional. Switch avisa cuando pasa esta fecha (UTC).`,"lifetime.expiresInvalid":`Elige una fecha real.`,"badge.temporary":`Temporal`,"badge.temporaryUntil":`Temporal hasta {date}`,"badge.permanent":`Permanente`,"badge.expired":`Vencida`,"badge.readyToRemove":`Lista para eliminar`,"toolbar.expired":`Vencidas`,"toolbar.readyToRemove":`Listas para eliminar`,"segments.title":`Segmentos (editar en YAML)`,"segments.unused":`sin uso`,"keys.one":`{count} clave`,"keys.other":`{count} claves`,"type.string":`Texto`,"type.number":`N\xFAmero`,"type.json":`JSON (solo lectura)`,"variant.off":`apagado`,"variant.rule":`Qu\xE9 entrega`,"variant.serve":`Una variante`,"variant.split":`Dividir por porcentaje`,"variant.serveSelect":`Variante entregada`,"variant.weight":`Parte de {variant}`,"variant.weightsHint":`N\xFAmeros enteros de 0 a 100 que suman 100. Sin clave, la divisi\xF3n entrega la variante apagada.`,"variant.weightsInvalid":`Las partes deben ser n\xFAmeros enteros de 0 a 100 que suman 100 (ahora {total}).`,"variant.targets":`Objetivos`,"variant.targetsFor":`Claves que siempre reciben {variant}`,"variant.targetsHint":`Claves o @segmentos, separados por espacio o coma. Una clave solo puede estar en una variante.`,"variant.targetsInvalid":`{entry} no es una clave (1 a 128 caracteres) ni un @segmento.`,"variant.targetsDuplicate":`{key} aparece en m\xE1s de una variante.`,"flag.variantRule":`Entrega {rule} (editar)`,"flag.targets":`{count} claves siempre reciben una variante fija`,"chip.targets":`{count} objetivos`,"create.type":`Tipo`,"create.typeBoolean":`Encendido o apagado`,"create.typeString":`Texto`,"create.typeNumber":`N\xFAmero`,"create.variants":`Variantes`,"create.variantName":`Variante {n}: nombre`,"create.variantValue":`Variante {n}: valor`,"create.addVariant":`Agregar variante`,"create.removeVariant":`Quitar variante {n}`,"create.off":`Variante entregada con la flag apagada`,"create.variantsHint":`2 a 20 variantes. Los nombres usan min\xFAsculas, d\xEDgitos y guiones bajos. Los valores JSON se escriben en YAML.`,"create.variantsInvalid":`Indica de 2 a 20 variantes con nombres distintos (min\xFAsculas, d\xEDgitos, guiones bajos) y valores v\xE1lidos.`},go={"app.title":`Switch`,"app.loading":`Carregando\u2026`,"nav.language":`Idioma`,"nav.signOut":`Sair`,"nav.signedInAs":`Conectado como {login}`,"auth.title":`Feature flags`,"auth.lead":`Entre com o GitHub para alterar as flags de {repository}.`,"auth.signIn":`Entrar com o GitHub`,"auth.failed":`N\xE3o foi poss\xEDvel entrar. Tente de novo.`,"auth.expired":`Sua sess\xE3o terminou. Entre de novo.`,"auth.notConfigured":`O painel ainda n\xE3o est\xE1 configurado neste servidor.`,"state.loadFailed":`N\xE3o foi poss\xEDvel carregar as flags. {detail}`,"state.retry":`Tentar de novo`,"state.reload":`Recarregar`,"state.empty":`Nenhuma flag ainda.`,"state.noProjects":`Um projeto re\xFAne as flags de um app. Criar um abre um pull request.`,"state.readOnly":`Voc\xEA pode ver as flags, mas n\xE3o alter\xE1-las: sua conta do GitHub n\xE3o tem permiss\xE3o de escrita neste reposit\xF3rio.`,"state.invalidFile":`{file} \xE9 inv\xE1lido e n\xE3o pode ser exibido: {problems}`,"project.new":`Novo projeto`,"flag.new":`Nova flag`,"flag.edit":`Editar flag`,"flag.delete":`Excluir`,"flag.on":`Ligada`,"flag.off":`Desligada`,"flag.rollout":`{percent}% dos usu\xE1rios`,"flag.allow":`{count} sempre ligados (editar no YAML)`,"flag.deny":`{count} sempre desligados (editar no YAML)`,"flag.change":`Alterar`,"env.direct":`Commit direto`,"env.pullRequest":`Pull request`,"change.title":`Alterar {flag} em {environment}`,"change.rollout":`Rollout (0 a 100)`,"change.summary":`{project}/{environment}/{flag}: {from} \u2192 {to}`,"change.route":`Como aplicar esta altera\xE7\xE3o`,"change.routeDirect":`Commit na main`,"change.routePullRequest":`Abrir um pull request`,"change.routeEmergency":`Desligamento de emerg\xEAncia`,"change.cancel":`Cancelar`,"change.noChange":`Nada para alterar.`,"change.invalidRollout":`Informe um n\xFAmero inteiro de 0 a 100.`,"create.flagTitle":`Nova flag em {project}`,"create.name":`Nome`,"create.nameHint":`Letras min\xFAsculas, n\xFAmeros e sublinhados, come\xE7ando por uma letra.`,"create.nameInvalid":`Use letras min\xFAsculas, n\xFAmeros e sublinhados, come\xE7ando por uma letra (at\xE9 63 caracteres).`,"create.description":`Descri\xE7\xE3o`,"create.descriptionInvalid":`Escreva uma descri\xE7\xE3o de 1 a 300 caracteres.`,"create.initial":`Estado inicial`,"create.submit":`Criar flag`,"create.projectTitle":`Novo projeto`,"create.projectName":`Nome do projeto`,"create.projectHint":`Letras min\xFAsculas e n\xFAmeros, come\xE7ando por uma letra.`,"create.projectInvalid":`Use letras min\xFAsculas e n\xFAmeros, come\xE7ando por uma letra (at\xE9 31 caracteres).`,"create.projectSubmit":`Abrir pull request`,"describe.title":`Editar {flag}`,"describe.submit":`Salvar`,"delete.title":`Excluir {flag}`,"delete.blocked":`Esta flag est\xE1 ligada em {environments}. Desligue-a em todos os ambientes antes de excluir.`,"delete.warn":`Isso remove a flag e a configura\xE7\xE3o dela de {project}. Digite o nome para confirmar.`,"delete.typeName":`Digite {flag} para confirmar`,"delete.submit":`Excluir flag`,"fallback.title":`A branch main \xE9 protegida`,"fallback.body":`O GitHub n\xE3o permite commit direto na main. Abrir um pull request com esta altera\xE7\xE3o?`,"fallback.submit":`Abrir pull request`,"workflow.notUpdated":"A flag foi salva, mas as op\xE7\xF5es do workflow de toggle n\xE3o foram atualizadas. Rode `switch workflows toggle --write` para atualiz\xE1-las.","conflict.message":`As flags mudaram desde que voc\xEA abriu a p\xE1gina. Elas foram recarregadas; revise e tente de novo.`,"error.forbidden":`Voc\xEA n\xE3o tem permiss\xE3o para fazer isso.`,"error.invalid":`A altera\xE7\xE3o n\xE3o \xE9 v\xE1lida: {problems}`,"error.upstream":`O GitHub n\xE3o respondeu. Tente de novo em instantes.`,"error.generic":`Algo deu errado. Tente de novo.`,"error.notFound":`N\xE3o encontrado. As flags podem ter mudado; recarregue e tente de novo.`,"status.committing":`Fazendo commit\u2026`,"status.committed":`Commit {sha} feito.`,"status.waitingDeploy":`Aguardando o in\xEDcio do deploy\u2026`,"status.deploying":`Fazendo deploy\u2026`,"status.propagating":`Deploy conclu\xEDdo. Aguardando a nova vers\xE3o entrar no ar\u2026`,"status.live":`No ar.`,"status.failed":`O deploy falhou.`,"status.timeout":`O deploy est\xE1 demorando mais que o esperado.`,"status.pullRequest":`Pull request #{number} aberto.`,"status.viewRun":`Ver deploy`,"status.viewPullRequest":`Ver pull request`,"status.dismiss":`Dispensar`,"pr.title":`Pull requests abertos`,"pr.none":`Nenhum pull request aberto.`,"pr.by":`por {author}`,"nav.readOnly":`Somente leitura`,"auth.heading":`Entrar no Switch`,"auth.note":`Suas permiss\xF5es no GitHub para o reposit\xF3rio definem o que voc\xEA pode alterar. Toda altera\xE7\xE3o \xE9 um commit ou pull request em seu nome.`,"dialog.close":`Fechar`,"aside.label":`Atividade do reposit\xF3rio`,"state.readOnlyTitle":`Somente leitura`,"state.invalidTitle":`Alguns arquivos de flags t\xEAm problemas`,"state.loadErrorTitle":`N\xE3o foi poss\xEDvel carregar as flags`,"state.noProjectsTitle":`Nenhum projeto ainda`,"conflict.title":`Flags recarregadas`,"error.title":`Algo deu errado`,"flags.one":`{count} flag`,"flags.other":`{count} flags`,"project.flagsOf":`{count} de {total} flags`,"toolbar.search":`Buscar flags`,"toolbar.searchPlaceholder":`Buscar por nome ou descri\xE7\xE3o`,"toolbar.project":`Projeto`,"toolbar.allProjects":`Todos os projetos`,"toolbar.onInProd":`Ligadas em prod`,"toolbar.partial":`Rollout parcial`,"toolbar.noResults":`Nenhuma flag corresponde a estes filtros.`,"toolbar.clear":`Limpar filtros`,"table.flag":`Flag`,"flag.actions":`A\xE7\xF5es de {flag}`,"chip.allow":`{count} allow`,"chip.deny":`{count} deny`,"rev.title":`Revis\xE3o`,"rev.showing":`Mostrando a main em`,"rev.live":`No ar`,"rev.same":`(igual ao exibido)`,"rev.behind":`(atr\xE1s da main)`,"rev.unknown":`Indispon\xEDvel`,"status.stepCommit":`Commit`,"status.stepDeploy":`Deploy`,"status.stepLive":`No ar`,"status.stepsLabel":`Progresso`,"status.done":`(conclu\xEDdo)`,"status.inProgress":`(em andamento)`,"status.failedStep":`(falhou)`,"change.state":`Estado`,"change.rolloutHint":`Parcela dos usu\xE1rios que recebem a flag quando ela est\xE1 ligada. As chaves allow e deny continuam valendo.`,"change.confirmDirect":`Commit na main`,"change.confirmPullRequest":`Abrir pull request`,"change.confirmEmergency":`Desligar agora`,"change.routeDirectDetail":`Entra no ar depois do deploy, em cerca de um minuto.`,"change.routePullRequestDetail":`Entra no ar quando algu\xE9m fizer o merge.`,"change.routeEmergencyDetail":`Pula a revis\xE3o e faz commit direto na main. Use s\xF3 para conter um problema em {environment}.`,"change.noChangeDetail":`Este j\xE1 \xE9 o estado atual na main.`,"create.projectNotice":`Projetos novos sempre passam por um pull request`,"fallback.untouched":`Nada foi alterado ainda.`,"pr.actionsFor":`A\xE7\xF5es do pull request #{number}`,"pr.accept":`Aceitar`,"pr.discard":`Descartar`,"pr.update":`Atualizar com a main`,"pr.conflicting":`Conflita com a main`,"pull.acceptTitle":`Aceitar o pull request #{number}`,"pull.discardTitle":`Descartar o pull request #{number}`,"pull.updateTitle":`Atualizar o pull request #{number} com a main`,"pull.loading":`Verificando o que ele muda\u2026`,"pull.loadFailed":`N\xE3o foi poss\xEDvel verificar este pull request. Feche esta janela e tente de novo.`,"pull.environments":`Ele muda as flags em: {environments}.`,"pull.discardEnvironments":`Ele mudaria as flags em: {environments}.`,"pull.noEnvironments":`Ele n\xE3o muda o estado de nenhuma flag.`,"pull.productionTitle":`Isto afeta a produ\xE7\xE3o`,"pull.productionBody":`{environments} muda assim que o deploy terminar.`,"pull.willUpdate":`Ele conflita com a main. Ao aceitar, ele \xE9 atualizado antes sobre a main, o que funciona quando as mudan\xE7as n\xE3o mexem na mesma flag.`,"pull.acceptBody":`O pull request \xE9 mesclado na main com a sua conta do GitHub e depois publicado.`,"pull.discardBody":`O pull request \xE9 fechado e a branch dele apagada. Nada \xE9 aplicado.`,"pull.updateBody":`A branch \xE9 reescrita sobre a main atual, mantendo esta mudan\xE7a. Se a main mudou a mesma flag, a atualiza\xE7\xE3o \xE9 recusada.`,"pull.acceptSubmit":`Aceitar e mesclar`,"pull.discardSubmit":`Descartar pull request`,"pull.updateSubmit":`Atualizar branch`,"status.discarded":`Pull request #{number} descartado.`,"status.updated":`Pull request #{number} atualizado com a main.`,"error.pullConflict":`Este pull request n\xE3o pode ser combinado com a main: {problems} Descarte-o e fa\xE7a a mudan\xE7a de novo.`,"error.protected":`A branch main exige uma aprova\xE7\xE3o antes de mesclar. Aprove e mescle no GitHub.`,"flag.segmentAllow":`Segmento {name}: sempre ligado (editar no YAML)`,"flag.segmentDeny":`Segmento {name}: sempre desligado (editar no YAML)`,"lifetime.label":`Dura\xE7\xE3o`,"lifetime.none":`N\xE3o definida`,"lifetime.temporary":`Tempor\xE1ria`,"lifetime.permanent":`Permanente`,"lifetime.expires":`Expira em`,"lifetime.expiresHint":`Opcional. O Switch avisa depois dessa data (UTC).`,"lifetime.expiresInvalid":`Escolha uma data v\xE1lida.`,"badge.temporary":`Tempor\xE1ria`,"badge.temporaryUntil":`Tempor\xE1ria at\xE9 {date}`,"badge.permanent":`Permanente`,"badge.expired":`Expirada`,"badge.readyToRemove":`Pronta para remover`,"toolbar.expired":`Expiradas`,"toolbar.readyToRemove":`Prontas para remover`,"segments.title":`Segmentos (editar no YAML)`,"segments.unused":`sem uso`,"keys.one":`{count} chave`,"keys.other":`{count} chaves`,"type.string":`Texto`,"type.number":`N\xFAmero`,"type.json":`JSON (somente leitura)`,"variant.off":`desligado`,"variant.rule":`O que entrega`,"variant.serve":`Uma variante`,"variant.split":`Dividir por percentual`,"variant.serveSelect":`Variante entregue`,"variant.weight":`Parte de {variant}`,"variant.weightsHint":`N\xFAmeros inteiros de 0 a 100 que somam 100. Sem chave, a divis\xE3o entrega a variante desligada.`,"variant.weightsInvalid":`As partes devem ser n\xFAmeros inteiros de 0 a 100 que somam 100 (agora {total}).`,"variant.targets":`Alvos`,"variant.targetsFor":`Chaves que sempre recebem {variant}`,"variant.targetsHint":`Chaves ou @segmentos, separados por espa\xE7o ou v\xEDrgula. Uma chave s\xF3 pode estar em uma variante.`,"variant.targetsInvalid":`{entry} n\xE3o \xE9 uma chave (1 a 128 caracteres) nem um @segmento.`,"variant.targetsDuplicate":`{key} aparece em mais de uma variante.`,"flag.variantRule":`Entrega {rule} (editar)`,"flag.targets":`{count} chaves sempre recebem uma variante fixa`,"chip.targets":`{count} alvos`,"create.type":`Tipo`,"create.typeBoolean":`Ligado ou desligado`,"create.typeString":`Texto`,"create.typeNumber":`N\xFAmero`,"create.variants":`Variantes`,"create.variantName":`Variante {n}: nome`,"create.variantValue":`Variante {n}: valor`,"create.addVariant":`Adicionar variante`,"create.removeVariant":`Remover variante {n}`,"create.off":`Variante entregue com a flag desligada`,"create.variantsHint":`2 a 20 variantes. Os nomes usam letras min\xFAsculas, d\xEDgitos e sublinhados. Valores JSON s\xE3o escritos no YAML.`,"create.variantsInvalid":`Informe de 2 a 20 variantes com nomes diferentes (min\xFAsculas, d\xEDgitos, sublinhados) e valores v\xE1lidos.`},_o=[`en`,`pt`,`es`],vo={en:mo,pt:go,es:ho},yo=`plunz_locale`,bo=`plunz_switch_locale`;function xo(e){let t=e?.trim().toLowerCase().split(/[-_]/)[0];return _o.find(e=>e===t)}function So(e){return xo(e.stored)??xo(e.cookie)??e.device?.map(xo).find(Boolean)??`en`}function Co(e,t){for(let n of e.split(`;`)){let e=n.indexOf(`=`);if(e!==-1&&n.slice(0,e).trim()===t)return decodeURIComponent(n.slice(e+1).trim())}}function wo(e,t){try{return e?.getItem(t)??null}catch{return null}}function To(){return So({stored:wo(typeof localStorage>`u`?void 0:localStorage,bo),cookie:typeof document>`u`?void 0:Co(document.cookie,yo),device:typeof navigator>`u`?void 0:navigator.languages?.length?navigator.languages:[navigator.language]})}var[Eo,Do]=V(To());function Oo(e){Do(e);try{localStorage.setItem(bo,e)}catch{}typeof document<`u`&&(document.documentElement.lang=e)}function ko(e,t){return t?e.replace(/\\{(\\w+)\\}/g,(e,n)=>n in t?String(t[n]):e):e}function Z(e,t){return ko(vo[Eo()][e],t)}var Ao=q(`<svg viewBox="0 0 24 24"fill=none stroke=currentColor stroke-width=2 stroke-linecap=round stroke-linejoin=round aria-hidden=true>`),jo=q(`<svg><circle cx=11 cy=11 r=7></svg>`,2),Mo=q(`<svg><path d="m20 20-3.5-3.5"></svg>`,2),No=q(`<svg><path d="M12 5v14M5 12h14"></svg>`,2),Po=q(`<svg><circle cx=5 cy=12 r=1 fill=currentColor></svg>`,2),Fo=q(`<svg><circle cx=12 cy=12 r=1 fill=currentColor></svg>`,2),Io=q(`<svg><circle cx=19 cy=12 r=1 fill=currentColor></svg>`,2),Lo=q(`<svg><path d="m5 12 5 5 9-10"></svg>`,2),Ro=q(`<svg><path d="M6 6l12 12M18 6 6 18"></svg>`,2),zo=q(`<svg><path d="m6 9 6 6 6-6"></svg>`,2),Bo=q(`<svg><circle cx=12 cy=12 r=3.5></svg>`,2),Vo=q(`<svg><path d="M3 12h5.5M15.5 12H21"></svg>`,2),Ho=q(`<svg><circle cx=6 cy=6 r=2.5></svg>`,2),Uo=q(`<svg><circle cx=6 cy=18 r=2.5></svg>`,2),Wo=q(`<svg><circle cx=18 cy=18 r=2.5></svg>`,2),Go=q(`<svg><path d="M6 8.5v7M18 15.5V9a3 3 0 0 0-3-3h-4m0 0 2.5-2.5M11 6l2.5 2.5"></svg>`,2),Ko=q(`<svg><path d="M12 3 2.5 20h19L12 3Z"></svg>`,2),qo=q(`<svg><path d="M12 10v4M12 17h.01"></svg>`,2),Jo=q(`<svg><circle cx=12 cy=12 r=9></svg>`,2),Yo=q(`<svg><path d="M12 11v5M12 8h.01"></svg>`,2),Xo=q(`<svg><rect x=5 y=11 width=14 height=9 rx=2></svg>`,2),Zo=q(`<svg><path d="M8 11V8a4 4 0 0 1 8 0v3"></svg>`,2),Qo=q(`<svg><path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6L12 3Z"></svg>`,2),$o=q(`<svg><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"></svg>`,2),es=q(`<svg><path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"></svg>`,2),ts=q(`<svg><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"></svg>`,2),ns=q(`<svg><path d="M12 3v8M6.4 6.4a8 8 0 1 0 11.2 0"></svg>`,2),rs=q(`<svg><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"></svg>`,2),is=q(`<svg><path d="M3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9s1-6.3 3.5-9Z"></svg>`,2),as=q(`<svg><path d="M6 20a2 2 0 0 1 0-4h13V4H7a2 2 0 0 0-2 2v12M9 8h6"></svg>`,2),os=q(`<svg><path d="m3 3 18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4-2.4M19 13a10 10 0 0 0-2.3-1.6M2 9.5a15 15 0 0 1 4.5-2.8M22 9.5A15 15 0 0 0 12 5.5h-.5M12 20h.01"></svg>`,2),ss=q(`<svg><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"></svg>`,2),cs=q(`<svg><path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7l-4-4Z"></svg>`,2),ls=q(`<svg><path d="M14 3v4h4"></svg>`,2),us=q(`<svg viewBox="0 0 16 16"fill=currentColor aria-hidden=true><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z">`),ds=q(`<svg viewBox="0 0 24 24"aria-hidden=true><rect class=sw-mark__bar x=1 y=6 width=22 height=12 rx=6></rect><circle class=sw-mark__knob cx=17 cy=12 r=4>`);function Q(e){var t=Ao();return Y(t,()=>e.children),G(()=>({e:e.size??16,t:e.size??16,a:_a(e.class)}),({e,t:n,a:r},i)=>{e!==i?.e&&J(t,`width`,e),n!==i?.t&&J(t,`height`,n),ma(t,r,i?.a)}),t}var fs=e=>H(Q,B(e,{get children(){return[jo(),Mo()]}})),ps=e=>H(Q,B(e,{get children(){return No()}})),ms=e=>H(Q,B(e,{get children(){return[Po(),Fo(),Io()]}})),hs=e=>H(Q,B(e,{get children(){return Lo()}})),gs=e=>H(Q,B(e,{get children(){return Ro()}})),_s=e=>H(Q,B(e,{get children(){return zo()}})),vs=e=>H(Q,B(e,{get children(){return[Bo(),Vo()]}})),ys=e=>H(Q,B(e,{get children(){return[Ho(),Uo(),Wo(),Go()]}})),bs=e=>H(Q,B(e,{get children(){return[Ko(),qo()]}})),xs=e=>H(Q,B(e,{get children(){return[Jo(),Yo()]}})),Ss=e=>H(Q,B(e,{get children(){return[Xo(),Zo()]}})),Cs=e=>H(Q,B(e,{get children(){return Qo()}})),ws=e=>H(Q,B(e,{get children(){return $o()}})),Ts=e=>H(Q,B(e,{get children(){return es()}})),Es=e=>H(Q,B(e,{get children(){return ts()}})),Ds=e=>H(Q,B(e,{get children(){return ns()}})),Os=e=>H(Q,B(e,{get children(){return rs()}})),ks=e=>H(Q,B(e,{get children(){return[Jo(),is()]}})),As=e=>H(Q,B(e,{get children(){return as()}})),js=e=>H(Q,B(e,{get children(){return os()}})),Ms=e=>H(Q,B(e,{get children(){return ss()}})),Ns=e=>H(Q,B(e,{get children(){return[cs(),ls()]}}));function Ps(e){var t=us();return G(()=>({e:e.size??16,t:e.size??16}),({e,t:n},r)=>{e!==r?.e&&J(t,`width`,e),n!==r?.t&&J(t,`height`,n)}),t}function Fs(e){var t=ds();return G(()=>({e:e.size??24,t:e.size??24}),({e,t:n},r)=>{e!==r?.e&&J(t,`width`,e),n!==r?.t&&J(t,`height`,n)}),t}var Is=q(`<dialog class=sw-dialog><div class=sw-dialog__head><div class=sw-dialog__heading><h2 class=sw-dialog__title></h2></div><!></div><div class=sw-dialog__body>`),Ls=q(`<div class=sw-dialog__desc>`),Rs=q(`<div class=sw-actions><!><!>`),zs=q(`<button type=button class=sw-iconbtn>`),Bs=q(`<button type=button role=switch class=sw-switch><span class=sw-switch__track aria-hidden=true><span class=sw-switch__thumb></span></span><span class=sw-switch__text aria-hidden=true>`),Vs=q(`<div class=sw-notice><span class=sw-notice__icon></span><div class=sw-notice__body><p class=sw-notice__title>`),Hs=q(`<div class=sw-notice__text>`),Us=q(`<div class=sw-notice__action>`),Ws=q(`<div class=sw-field><label class=sw-field__label></label><div class=sw-field__control><input type=text class=sw-input autocomplete=off autocapitalize=none></div><!><!>`),Gs=q(`<span class=sw-field__suffix aria-hidden=true>`),Ks=q(`<p class=sw-field__error><!><!>`),qs=q(`<p class=sw-field__hint>`),Js=q(`<span class=sw-badge><!><!>`);function Ys(e){let t=Oi(),n;vr(()=>{typeof n.showModal==`function`?n.showModal():n.setAttribute(`open`,``),n.querySelector(`[data-autofocus], input:not([type=radio]):not([disabled]), textarea`)?.focus()});var r=Is(),i=r.firstChild,a=i.firstChild,o=a.firstChild,s=a.nextSibling,c=i.nextSibling;r._$$click=t=>{t.target===n&&e.onClose()},r.addEventListener(`close`,()=>e.onClose()),J(r,`aria-labelledby`,t);var l=n;return typeof l==`function`||Array.isArray(l)?Da(()=>l,r):n=r,Y(i,(()=>{var t=K(()=>!!e.danger);return()=>t()?H(bs,{size:20,class:`sw-dialog__icon`}):void 0})(),a),J(o,`id`,t),Y(o,()=>e.title),Y(a,(()=>{var t=K(()=>!!e.description);return()=>t()?(()=>{var t=Ls();return Y(t,()=>e.description),t})():void 0})(),null),Y(i,H(Zs,{get label(){return Z(`dialog.close`)},onClick:()=>e.onClose(),get children(){return H(gs,{size:18})}}),s),Y(c,()=>e.children),G(()=>e.danger?`true`:void 0,e=>{J(r,`data-danger`,e)}),r}function Xs(e){var t=Rs(),n=t.firstChild,r=n.nextSibling;return Y(t,H(X,{type:`button`,variant:`outline`,onClick:()=>e.onCancel(),get children(){return Z(`change.cancel`)}}),n),Y(t,H(X,{type:`submit`,variant:`solid`,get accent(){return e.danger?`red`:void 0},get disabled(){return e.disabled},get children(){return e.confirm}}),r),t}function Zs(e){var t=zs();return t._$$click=()=>e.onClick?.(),Y(t,()=>e.children),G(()=>({e:e.label,t:e.label,a:e.disabled}),({e,t:n,a:r},i)=>{e!==i?.e&&J(t,`aria-label`,e),n!==i?.t&&J(t,`title`,n),r!==i?.a&&J(t,`disabled`,r)}),t}function Qs(e){var t=Bs(),n=t.firstChild.nextSibling;return t._$$click=()=>e.onToggle(),Y(n,(()=>{var t=K(()=>!!e.on);return()=>t()?Z(`flag.on`):Z(`flag.off`)})()),G(()=>({e:e.on?`true`:`false`,t:e.label,a:e.disabled}),({e,t:n,a:r},i)=>{e!==i?.e&&J(t,`aria-checked`,e),n!==i?.t&&J(t,`aria-label`,n),r!==i?.a&&J(t,`disabled`,r)}),t}function $s(e){let t=()=>e.tone??`info`;var n=Vs(),r=n.firstChild,i=r.nextSibling,a=i.firstChild;return Y(r,()=>e.icon??(t()===`info`?H(xs,{size:18}):H(bs,{size:18}))),Y(a,()=>e.title),Y(i,(()=>{var t=K(()=>!!e.children);return()=>t()?(()=>{var t=Hs();return Y(t,()=>e.children),t})():void 0})(),null),Y(n,(()=>{var t=K(()=>!!e.action);return()=>t()?(()=>{var t=Us();return Y(t,()=>e.action),t})():void 0})(),null),G(()=>({e:t(),t:e.role??(t()===`danger`?`alert`:`status`)}),({e,t},r)=>{e!==r?.e&&J(n,`data-tone`,e),t!==r?.t&&J(n,`role`,t)}),n}function ec(e){let t=Oi(),n=()=>e.error?`${t}-error`:e.hint?`${t}-hint`:void 0;var r=Ws(),i=r.firstChild,a=i.nextSibling,o=a.firstChild,s=a.nextSibling,c=s.nextSibling;return J(i,`for`,t),Y(i,()=>e.label),o._$$input=t=>e.onInput(t.currentTarget.value),J(o,`id`,t),Y(a,(()=>{var t=K(()=>!!e.suffix);return()=>t()?(()=>{var t=Gs();return Y(t,()=>e.suffix),t})():void 0})(),null),Y(r,(()=>{var n=K(()=>!!e.error);return()=>n()?(()=>{var n=Ks(),r=n.firstChild,i=r.nextSibling;return J(n,`id`,`${t}-error`),Y(n,H(bs,{size:16}),r),Y(n,()=>e.error,i),n})():void 0})(),s),Y(r,(()=>{var n=K(()=>!(e.error||!e.hint));return()=>n()?(()=>{var n=qs();return J(n,`id`,`${t}-hint`),Y(n,()=>e.hint),n})():void 0})(),c),G(()=>({e:e.mono?`true`:void 0,t:e.suffix?`true`:void 0,a:e.value,o:e.inputmode,i:e.maxlength,n:e.error?`true`:void 0,s:n(),h:Mi()}),({e,t,a:n,o:r,i,n:a,s,h:c},l)=>{e!==l?.e&&J(o,`data-mono`,e),t!==l?.t&&J(o,`data-suffix`,t),n===l?.a&&c||(o.value=n??``),r!==l?.o&&J(o,`inputmode`,r),i!==l?.i&&J(o,`maxlength`,i),a!==l?.n&&J(o,`aria-invalid`,a),s!==l?.s&&J(o,`aria-describedby`,s)}),r}function tc(e){var t=Js(),n=t.firstChild,r=n.nextSibling;return Y(t,(()=>{var t=K(()=>e.policy===`direct`);return()=>t()?H(vs,{size:12}):H(ys,{size:12})})(),n),Y(t,(()=>{var t=K(()=>e.policy===`direct`);return()=>t()?Z(`env.direct`):Z(`env.pullRequest`)})(),r),G(()=>e.policy,e=>{J(t,`data-policy`,e)}),t}Qi([`click`,`input`]);var nc={query:``,project:``,onInProd:!1,partial:!1,expired:!1,readyToRemove:!1},rc=e=>e.query.trim()!==``||e.project!==``||e.onInProd||e.partial||e.expired||e.readyToRemove;function ic(e,t){return(e[t]?.change??`pull_request`)===`pull_request`||t===`prod`||t===`production`}function ac(e,t){return Object.entries(e.states).some(([e,n])=>ic(t,e)&&n.enabled&&n.rollout>0)}function oc(e){return Object.values(e.states).some(e=>e.enabled&&e.rollout>0&&e.rollout<100)}function sc(e,t,n,r){let i=r.query.trim().toLowerCase();return!(i&&!e.toLowerCase().includes(i)&&!t.description.toLowerCase().includes(i)||r.onInProd&&!ac(t,n)||r.partial&&!oc(t)||r.expired&&!t.findings.includes(`expired`)||r.readyToRemove&&!t.findings.includes(`ready_to_remove`))}function cc(e,t){let n=rc(t);return Object.keys(e.projects).sort().filter(e=>t.project===``||e===t.project).map(n=>{let r=e.projects[n],i=Object.keys(r.flags).sort().filter(n=>sc(n,r.flags[n],e.environments,t));return{project:n,total:Object.keys(r.flags).length,flags:i}}).filter(e=>!n||e.flags.length>0)}new TextEncoder;function lc(e){let t=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(e);if(!t)return!1;let[n,r,i]=[Number(t[1]),Number(t[2]),Number(t[3])],a=new Date(Date.UTC(n,r-1,i));return a.getUTCFullYear()===n&&a.getUTCMonth()===r-1&&a.getUTCDate()===i}var uc=q(`<fieldset class=sw-fieldset><legend></legend><div class=sw-seg></div><!><!>`),dc=q(`<fieldset class=sw-fieldset><legend></legend><!><!>`),fc=q(`<label class=sw-seg__item><input type=radio>`),pc=q(`<div class=sw-field><label class=sw-field__label></label><select class=sw-select>`),mc=q(`<option>`),hc=q(`<p class=sw-field__error role=alert><!><!>`),gc=q(`<p class=sw-field__hint>`),_c=q(`<fieldset class=sw-fieldset><legend></legend><button type=button class=sw-chipbtn><!><!></button><div class=sw-field><label class=sw-field__label></label><select class=sw-select></select></div><!>`),vc=q(`<div class=sw-variant-row><!><button type=button class=sw-iconbtn>`),yc=e=>Object.keys(e.variants??{}).sort();function bc(e,t){let n=yc(e),r=t.serve??e.off??n[0]??``,[i,a]=V(t.split===void 0?`serve`:`split`),[o,s]=V(r),[c,l]=V(Object.fromEntries(n.map(e=>[e,String(t.split?.[e]??(e===r?100:0))]))),[u,d]=V(Object.fromEntries(n.map(e=>[e,(t.targets?.[e]??[]).join(` `)])));return{mode:i,setMode:a,serve:o,setServe:s,weights:c,setWeight:(e,t)=>l(n=>({...n,[e]:t})),targets:u,setTargets:(e,t)=>d(n=>({...n,[e]:t}))}}var xc=/^\\d{1,3}$/;function Sc(e,t){let n={},r=0,i=!0;for(let a of t){let t=(e.weights()[a]??``).trim(),o=xc.test(t)?Number(t):NaN;!Number.isInteger(o)||o>100?i=!1:(n[a]=o,r+=o)}return i&&r===100?{split:n,total:r}:{total:r}}function Cc(e,t){let n={},r=new Map,i;for(let a of t){let t=[...new Set((e.targets()[a]??``).split(/[\\s,]+/).filter(e=>e!==``))];for(let e of t){!to.test(e)&&!ro.test(e)&&(i??=Z(`variant.targetsInvalid`,{entry:e}));let t=r.get(e);t!==void 0&&t!==a&&!ro.test(e)&&(i??=Z(`variant.targetsDuplicate`,{key:e})),r.set(e,a)}t.length>0&&(n[a]=t)}return i===void 0?{targets:n}:{targets:n,problem:i}}function wc(e){let t=()=>yc(e.flag),n=Oi(),r=Oi();return[(()=>{var i=uc(),a=i.firstChild,o=a.nextSibling,s=o.nextSibling,c=s.nextSibling;return Y(a,()=>Z(`variant.rule`)),Y(o,H(U,{each:[`serve`,`split`],children:t=>(()=>{var r=fc(),i=r.firstChild;return i.addEventListener(`change`,()=>e.form.setMode(t)),J(i,`name`,n),Y(r,()=>Z(t===`serve`?`variant.serve`:`variant.split`),null),G(()=>({e:e.form.mode()===t?`true`:`false`,t:e.form.mode()===t,a:Mi()}),({e,t,a:n},a)=>{e!==a?.e&&J(r,`data-checked`,e),t===a?.t&&n||(i.checked=t)}),r})()})),Y(i,(()=>{var n=K(()=>e.form.mode()===`serve`);return()=>n()?(()=>{var n=pc(),i=n.firstChild,a=i.nextSibling;return J(i,`for`,r),Y(i,()=>Z(`variant.serveSelect`)),a.addEventListener(`change`,t=>e.form.setServe(t.currentTarget.value)),J(a,`id`,r),Y(a,H(U,{get each(){return t()},children:t=>(()=>{var n=mc();return n.value=t,Y(n,t),G(()=>t===e.form.serve(),e=>{n.selected=e}),n})()})),G(()=>e.form.serve(),e=>{sa(a,`value`,e)}),n})():void 0})(),s),Y(i,(()=>{var n=K(()=>e.form.mode()===`split`);return()=>n()?[H(U,{get each(){return t()},children:t=>H(ec,{get label(){return Z(`variant.weight`,{variant:t})},mono:!0,suffix:`%`,inputmode:`numeric`,get value(){return e.form.weights()[t]??``},onInput:n=>e.form.setWeight(t,n)})}),H(W,{get when(){return e.weightsError},get fallback(){var e=gc();return Y(e,()=>Z(`variant.weightsHint`)),e},get children(){var t=hc(),n=t.firstChild,r=n.nextSibling;return Y(t,H(bs,{size:16}),n),Y(t,()=>e.weightsError,r),t}})]:void 0})(),c),i})(),(()=>{var n=dc(),r=n.firstChild,i=r.nextSibling,a=i.nextSibling;return Y(r,()=>Z(`variant.targets`)),Y(n,H(U,{get each(){return t()},children:t=>H(ec,{get label(){return Z(`variant.targetsFor`,{variant:t})},mono:!0,get value(){return e.form.targets()[t]??``},onInput:n=>e.form.setTargets(t,n)})}),i),Y(n,(()=>{var t=K(()=>!!e.targetsError);return()=>t()?(()=>{var t=hc(),n=t.firstChild,r=n.nextSibling;return Y(t,H(bs,{size:16}),n),Y(t,()=>e.targetsError,r),t})():(()=>{var e=gc();return Y(e,()=>Z(`variant.targetsHint`)),e})()})(),a),n})()]}function Tc(e,t){if(t.length<2||t.length>20)return;let n={};for(let r of t){if(!no.test(r.name)||Object.hasOwn(n,r.name))return;if(e===`string`){if(r.value.length>1e3)return;n[r.name]=r.value}else{let e=r.value.trim()===``?NaN:Number(r.value);if(!Number.isFinite(e))return;n[r.name]=e}}return n}function Ec(e){let t=Oi(),n=(t,n)=>e.onRows(e=>e.map((e,r)=>r===t?{...e,...n}:e)),r=()=>e.rows.map(e=>e.name).filter(e=>no.test(e));var i=_c(),a=i.firstChild,o=a.nextSibling,s=o.firstChild,c=s.nextSibling,l=o.nextSibling,u=l.firstChild,d=u.nextSibling,f=l.nextSibling;return Y(a,()=>Z(`create.variants`)),Y(i,H(U,{get each(){return e.rows},children:(t,r)=>(()=>{var i=vc(),a=i.firstChild,o=a.nextSibling;return Y(i,H(ec,{get label(){return Z(`create.variantName`,{n:r()+1})},mono:!0,get value(){return t.name},onInput:e=>n(r(),{name:e})}),a),Y(i,H(ec,{get label(){return Z(`create.variantValue`,{n:r()+1})},get mono(){return e.type===`number`},get inputmode(){return e.type===`number`?`numeric`:`text`},get value(){return t.value},onInput:e=>n(r(),{value:e})}),o),o._$$click=()=>e.onRows(e=>e.filter((e,t)=>t!==r())),Y(o,H(gs,{size:16})),G(()=>({e:Z(`create.removeVariant`,{n:r()+1}),t:Z(`create.removeVariant`,{n:r()+1}),a:e.rows.length<=2}),({e,t,a:n},r)=>{e!==r?.e&&J(o,`aria-label`,e),t!==r?.t&&J(o,`title`,t),n!==r?.a&&J(o,`disabled`,n)}),i})()}),o),o._$$click=()=>e.onRows(e=>[...e,{name:``,value:``}]),Y(o,H(ps,{size:14}),s),Y(o,()=>Z(`create.addVariant`),c),J(u,`for`,t),Y(u,()=>Z(`create.off`)),d.addEventListener(`change`,t=>e.onOff(t.currentTarget.value)),J(d,`id`,t),Y(d,H(U,{get each(){return r()},children:t=>(()=>{var n=mc();return n.value=t,Y(n,t),G(()=>t===e.off,e=>{n.selected=e}),n})()})),Y(i,(()=>{var t=K(()=>!!e.error);return()=>t()?(()=>{var t=hc(),n=t.firstChild,r=n.nextSibling;return Y(t,H(bs,{size:16}),n),Y(t,()=>e.error,r),t})():(()=>{var e=gc();return Y(e,()=>Z(`create.variantsHint`)),e})()})(),f),G(()=>({e:e.rows.length>=20,t:e.off,a:Mi()}),({e,t,a:n},r)=>{e!==r?.e&&J(o,`disabled`,e),t===r?.t&&n||sa(d,`value`,t)}),i}Qi([`click`]);var Dc=q(`<p class=sw-flag__badges><span class=sw-badge>`),Oc=q(`<span class=sw-chip><!><!>`);function kc(e,t=36){let n=JSON.stringify(e);return n.length>t?`${n.slice(0,t-1)}\u2026`:n}function Ac(e){return e.serve===void 0?e.split===void 0?`\u2013`:Object.entries(e.split).filter(([,e])=>e>0).map(([e,t])=>`${e} ${t}%`).join(` \xB7 `):e.serve}function jc(e){return Object.values(e.targets??{}).reduce((e,t)=>e+t.length,0)}function Mc(e){return K(()=>K(()=>!!e.flag.type)()?(()=>{var t=Dc(),n=t.firstChild;return Y(n,()=>Z(`type.${e.flag.type}`)),Y(t,H(U,{get each(){return Object.entries(e.flag.variants??{})},children:([t,n])=>(()=>{var r=Oc(),i=r.firstChild,a=i.nextSibling;return Y(r,()=>`${t} = ${kc(n)}`,i),Y(r,(()=>{var n=K(()=>t===e.flag.off);return()=>n()?` (${Z(`variant.off`)})`:``})(),a),G(()=>JSON.stringify(n,null,2),e=>{J(r,`title`,e)}),r})()}),null),G(()=>e.flag.type,e=>{J(n,`data-type`,e)}),t})():void 0)}var Nc=q(`<label class=sw-route><input type=radio><span class=sw-route__text><span class=sw-route__title><!><!></span><span class=sw-route__detail>`),Pc=q(`<div class=sw-field><label class=sw-field__label></label><select class=sw-select><option value></option><option value=temporary></option><option value=permanent>`),Fc=q(`<div class=sw-field><label class=sw-field__label></label><div class=sw-field__control><input type=date class=sw-input>`),Ic=q(`<p class=sw-field__error><!><!>`),Lc=q(`<p class=sw-field__hint>`),Rc=q(`<form class=sw-form><p class="sw-summary sw-mono"></p><fieldset class=sw-fieldset><legend></legend><div class=sw-seg></div></fieldset><!><!><!>`),zc=q(`<span class=sw-dialog__env><span class=sw-mono>`),Bc=q(`<label class=sw-seg__item><input type=radio><span class=sw-seg__dot aria-hidden=true>`),Vc=q(`<fieldset class=sw-fieldset><legend></legend><div class=sw-routes><!><!>`),Hc=q(`<form class=sw-form><!><!><!><div class=sw-field><label class=sw-field__label></label><select class=sw-select><option value=boolean></option><option value=string></option><option value=number></option></select></div><fieldset class=sw-fieldset><legend></legend><div class=sw-initial></div></fieldset><!>`),Uc=q(`<div class=sw-field><label for=sw-new-flag-project class=sw-field__label></label><select id=sw-new-flag-project class=sw-select>`),Wc=q(`<option>`),Gc=q(`<div class=sw-row><span class=sw-mono>`),Kc=q(`<form class=sw-form><!><!><!>`),qc=q(`<span class=sw-mono>/<!>`),Jc=q(`<form class=sw-form><!><!>`),Yc=q(`<p>`),Xc=q(`<p class=sw-blocked role=alert>`),Zc=q(`<form class=sw-form><p></p><p class=sw-hint>`),Qc=q(`<form class=sw-form><!><!><p class=sw-hint></p><!>`),$c=q(`<span>`),el=q(`<p class=sw-hint role=status>`),tl=q(`<p class=sw-hint>`),nl=e=>Z(e?`flag.on`:`flag.off`);function rl(e){var t=Nc(),n=t.firstChild,r=n.nextSibling.firstChild,i=r.firstChild,a=i.nextSibling,o=r.nextSibling;return n.addEventListener(`change`,()=>e.onSelect()),Y(r,()=>e.icon,i),Y(r,()=>e.title,a),Y(o,()=>e.detail),G(()=>({e:e.checked?`true`:`false`,t:e.danger?`true`:void 0,a:e.name,o:e.checked,i:Mi()}),({e,t:r,a:i,o:a,i:o},s)=>{e!==s?.e&&J(t,`data-checked`,e),r!==s?.t&&J(t,`data-danger`,r),i!==s?.a&&J(n,`name`,i),a===s?.o&&o||(n.checked=a)}),t}function il(e){let t=Oi(),n=Oi();return[(()=>{var n=Pc(),r=n.firstChild,i=r.nextSibling,a=i.firstChild,o=a.nextSibling,s=o.nextSibling;return J(r,`for`,t),Y(r,()=>Z(`lifetime.label`)),i.addEventListener(`change`,t=>e.onLifetime(t.currentTarget.value)),J(i,`id`,t),Y(a,()=>Z(`lifetime.none`)),Y(o,()=>Z(`lifetime.temporary`)),Y(s,()=>Z(`lifetime.permanent`)),G(()=>({e:e.lifetime,t:e.lifetime===``,a:e.lifetime===`temporary`,o:e.lifetime===`permanent`,i:Mi()}),({e,t,a:n,o:r,i:c},l)=>{e===l?.e&&c||sa(i,`value`,e),t===l?.t&&c||(a.selected=t),n===l?.a&&c||(o.selected=n),r===l?.o&&c||(s.selected=r)}),n})(),K(()=>K(()=>e.lifetime===`temporary`)()?(()=>{var t=Fc(),r=t.firstChild,i=r.nextSibling.firstChild;return J(r,`for`,n),Y(r,()=>Z(`lifetime.expires`)),i._$$input=t=>e.onExpires(t.currentTarget.value),J(i,`id`,n),J(i,`aria-describedby`,`${n}-note`),Y(t,(()=>{var t=K(()=>!!e.error);return()=>t()?(()=>{var t=Ic(),r=t.firstChild,i=r.nextSibling;return J(t,`id`,`${n}-note`),Y(t,H(bs,{size:16}),r),Y(t,()=>e.error,i),t})():(()=>{var e=Lc();return J(e,`id`,`${n}-note`),Y(e,()=>Z(`lifetime.expiresHint`)),e})()})(),null),G(()=>({e:e.expires,t:e.error?`true`:void 0,a:Mi()}),({e,t,a:n},r)=>{e===r?.e&&n||(i.value=e??``),t!==r?.t&&J(i,`aria-invalid`,t)}),t})():void 0)]}var al=(e,t)=>e!==`temporary`||t===``||lc(t);function ol(e){let t=()=>e.data.flags[e.flag],n=()=>t().states[e.environment],r=()=>t().type!==void 0,i=bc(t(),n()),a=()=>yc(t()),o=()=>Sc(i,a()),s=()=>Cc(i,a()),c=()=>i.mode()===`split`?o().split:void 0,l=()=>r()&&(i.mode()===`serve`?n().serve!==i.serve():n().split===void 0||JSON.stringify(Object.entries(n().split??{}).sort())!==JSON.stringify(Object.entries(c()??{}).sort())),u=()=>r()&&JSON.stringify(Object.entries(n().targets??{}).sort())!==JSON.stringify(Object.entries(s().targets).sort()),d=()=>!r()||(i.mode()===`serve`||c()!==void 0)&&s().problem===void 0,[f,p]=V(e.enabled),[m,h]=V(String(n().rollout)),[g,_]=V(`policy`),v=wi(()=>/^\\d{1,3}$/.test(m().trim())?Number(m()):NaN),y=()=>r()||Number.isInteger(v())&&v()>=0&&v()<=100,b=()=>f()!==n().enabled,x=()=>!r()&&y()&&v()!==n().rollout,S=()=>(l()||u())&&d(),C=()=>b()||x()||S(),w=()=>e.policy.change===`pull_request`&&e.policy.emergency_off&&n().enabled&&!f()&&!x()&&!S(),T=()=>g()===`emergency_off`&&!w()?`policy`:g(),E=()=>T()===`emergency_off`?Z(`change.confirmEmergency`):T()===`pull_request`||e.policy.change===`pull_request`?Z(`change.confirmPullRequest`):Z(`change.confirmDirect`),D=async t=>{if(t.preventDefault(),!C()||!y()||!d()||e.busy)return;let n={type:`set`,project:e.project,sha:e.data.sha,environment:e.environment,flag:e.flag,...b()?{enabled:f()}:{},...x()?{rollout:v()}:{},...S()&&l()&&i.mode()===`serve`?{serve:i.serve()}:{},...S()&&l()&&i.mode()===`split`&&c()?{split:c()}:{},...S()&&u()?{targets:s().targets}:{},...T()===`policy`?{}:{route:T()}};await e.onSubmit(n)&&e.onClose()},ee=`route-${e.flag}`,te=`state-${e.flag}`;return H(Ys,{get title(){return Z(`change.title`,{flag:e.flag,environment:e.environment})},get description(){var t=zc(),n=t.firstChild;return Y(n,()=>e.environment),Y(t,H(tc,{get policy(){return e.policy.change}}),null),t},get onClose(){return e.onClose},get children(){var a=Rc(),l=a.firstChild,u=l.nextSibling,g=u.firstChild,b=g.nextSibling,x=u.nextSibling,S=x.nextSibling,ne=S.nextSibling;return a.addEventListener(`submit`,D),Y(l,()=>Z(`change.summary`,{project:e.project,environment:e.environment,flag:e.flag,from:r()?`${nl(n().enabled)} ${Ac(n())}`:`${nl(n().enabled)} ${n().rollout}%`,to:r()?`${nl(f())} ${i.mode()===`serve`?i.serve():c()?Ac({enabled:!0,rollout:100,split:c()}):`?`}`:`${nl(f())} ${y()?v():`?`}%`})),Y(g,()=>Z(`change.state`)),Y(b,H(U,{each:[!0,!1],children:e=>(()=>{var t=Bc(),n=t.firstChild;return J(t,`data-on`,e?`true`:`false`),n.addEventListener(`change`,()=>p(e)),J(n,`name`,te),Y(t,()=>nl(e),null),G(()=>({e:f()===e?`true`:`false`,t:f()===e,a:Mi()}),({e,t:r,a:i},a)=>{e!==a?.e&&J(t,`data-checked`,e),r===a?.t&&i||(n.checked=r)}),t})()})),Y(a,(()=>{var e=K(()=>!!r());return()=>e()?H(wc,{get flag(){return t()},form:i,get weightsError(){return K(()=>i.mode()===`split`&&c()===void 0)()?Z(`variant.weightsInvalid`,{total:o().total}):void 0},get targetsError(){return s().problem}}):H(ec,{get label(){return Z(`change.rollout`)},get hint(){return Z(`change.rolloutHint`)},mono:!0,suffix:`%`,inputmode:`numeric`,get value(){return m()},onInput:h,get error(){return K(()=>!!y())()?void 0:Z(`change.invalidRollout`)}})})(),x),Y(a,(()=>{var t=K(()=>!!C());return()=>t()?(()=>{var t=Vc(),n=t.firstChild,r=n.nextSibling,i=r.firstChild,a=i.nextSibling;return Y(n,()=>Z(`change.route`)),Y(r,(()=>{var t=K(()=>e.policy.change===`direct`);return()=>t()?[H(rl,{name:ee,get checked(){return T()===`policy`},get title(){return Z(`change.routeDirect`)},get detail(){return Z(`change.routeDirectDetail`)},get icon(){return H(vs,{size:15})},onSelect:()=>_(`policy`)}),H(rl,{name:ee,get checked(){return T()===`pull_request`},get title(){return Z(`change.routePullRequest`)},get detail(){return Z(`change.routePullRequestDetail`)},get icon(){return H(ys,{size:15})},onSelect:()=>_(`pull_request`)})]:H(rl,{name:ee,get checked(){return T()===`policy`},get title(){return Z(`change.routePullRequest`)},get detail(){return Z(`change.routePullRequestDetail`)},get icon(){return H(ys,{size:15})},onSelect:()=>_(`policy`)})})(),i),Y(r,(()=>{var t=K(()=>!!w());return()=>t()?H(rl,{name:ee,danger:!0,get checked(){return T()===`emergency_off`},get title(){return Z(`change.routeEmergency`)},get detail(){return Z(`change.routeEmergencyDetail`,{environment:e.environment})},get icon(){return H(Ds,{size:15})},onSelect:()=>_(`emergency_off`)}):void 0})(),a),t})():H($s,{get title(){return Z(`change.noChange`)},get children(){return Z(`change.noChangeDetail`)}})})(),S),Y(a,H(Xs,{get confirm(){return E()},get onCancel(){return e.onClose},get danger(){return T()===`emergency_off`},get disabled(){return!C()||!y()||!d()||e.busy}}),ne),a}})}function sl(e){let[t,n]=V(e.project),r=()=>e.projects[t()],[i,a]=V(``),[o,s]=V(``),[c,l]=V(!1),[u,d]=V({}),[f,p]=V(``),[m,h]=V(``),[g,_]=V(`boolean`),[v,y]=V([{name:``,value:``},{name:``,value:``}]),[b,x]=V(``),S=()=>g()===`boolean`?void 0:Tc(g(),v()),C=()=>b()in(S()??{})?b():Object.keys(S()??{})[0]??``,w=()=>g()===`boolean`||S()!==void 0,T=Oi(),E=()=>Object.keys(e.projects).sort(),D=()=>eo.test(i())&&!(i()in r().flags),ee=()=>o().trim().length>=1&&o().length<=300,te=async n=>{if(n.preventDefault(),l(!0),!D()||!ee()||!al(f(),m())||!w()||e.busy)return;let a=Object.fromEntries(r().environments.filter(e=>u()[e]).map(e=>[e,g()===`boolean`?{enabled:!0}:{enabled:!0,serve:C()}]));await e.onSubmit({type:`create_flag`,project:t(),sha:r().sha,flag:i(),description:o().trim(),...f()===``?{}:{lifetime:f()},...f()===`temporary`&&m()!==``?{expires:m()}:{},...g()===`boolean`?{}:{flagType:g(),variants:S(),off:C()},...Object.keys(a).length?{states:a}:{}})&&e.onClose()};return H(Ys,{get title(){return Z(`create.flagTitle`,{project:t()})},get onClose(){return e.onClose},get children(){var l=Hc(),b=l.firstChild,S=b.nextSibling,ne=S.nextSibling,re=ne.nextSibling,ie=re.firstChild,O=ie.nextSibling,ae=O.firstChild,oe=ae.nextSibling,se=oe.nextSibling,ce=re.nextSibling,le=ce.firstChild,ue=le.nextSibling,de=ce.nextSibling;return l.addEventListener(`submit`,te),Y(l,(()=>{var e=K(()=>E().length>1);return()=>e()?(()=>{var e=Uc(),r=e.firstChild,i=r.nextSibling;return Y(r,()=>Z(`toolbar.project`)),i.addEventListener(`change`,e=>(n(e.currentTarget.value),d({}))),Y(i,H(U,{get each(){return E()},children:e=>(()=>{var n=Wc();return n.value=e,Y(n,e),G(()=>e===t(),e=>{n.selected=e}),n})()})),G(()=>t(),e=>{sa(i,`value`,e)}),e})():void 0})(),b),Y(l,H(ec,{get label(){return Z(`create.name`)},get hint(){return Z(`create.nameHint`)},mono:!0,get value(){return i()},onInput:a,get error(){return K(()=>!(!c()||D()))()?Z(`create.nameInvalid`):void 0}}),S),Y(l,H(ec,{get label(){return Z(`create.description`)},get value(){return o()},maxlength:300,onInput:s,get error(){return K(()=>!(!c()||ee()))()?Z(`create.descriptionInvalid`):void 0}}),ne),Y(l,H(il,{get lifetime(){return f()},onLifetime:p,get expires(){return m()},onExpires:h,get error(){return K(()=>!(!c()||al(f(),m())))()?Z(`lifetime.expiresInvalid`):void 0}}),re),J(ie,`for`,T),Y(ie,()=>Z(`create.type`)),O.addEventListener(`change`,e=>_(e.currentTarget.value)),J(O,`id`,T),Y(ae,()=>Z(`create.typeBoolean`)),Y(oe,()=>Z(`create.typeString`)),Y(se,()=>Z(`create.typeNumber`)),Y(l,(()=>{var e=K(()=>g()!==`boolean`);return()=>e()?H(Ec,{get type(){return g()},get rows(){return v()},onRows:y,get off(){return C()},onOff:x,get error(){return K(()=>!(!c()||w()))()?Z(`create.variantsInvalid`):void 0}}):void 0})(),ce),Y(le,()=>Z(`create.initial`)),Y(ue,H(U,{get each(){return r().environments},children:e=>(()=>{var t=Gc(),n=t.firstChild;return Y(n,e),Y(t,H(Qs,{get on(){return!!u()[e]},get label(){return`${e}: ${nl(!!u()[e])}`},onToggle:()=>d({...u(),[e]:!u()[e]})}),null),t})()})),Y(l,H(Xs,{get confirm(){return Z(`create.submit`)},get onCancel(){return e.onClose},get disabled(){return e.busy}}),de),G(()=>({e:g(),t:g()===`boolean`,a:g()===`string`,o:g()===`number`,i:Mi()}),({e,t,a:n,o:r,i},a)=>{e===a?.e&&i||sa(O,`value`,e),t===a?.t&&i||(ae.selected=t),n===a?.a&&i||(oe.selected=n),r===a?.o&&i||(se.selected=r)}),l}})}function cl(e){let t=()=>e.data.flags[e.flag],[n,r]=V(t().description),[i,a]=V(t().lifetime??``),[o,s]=V(t().expires??``),c=()=>n().trim().length>=1&&n().length<=300&&al(i(),o()),l=()=>i()===``?null:i()===`temporary`?`temporary`:`permanent`,u=()=>i()===`temporary`&&o()!==``?o():null,d=()=>l()!==(t().lifetime??null),f=()=>u()!==(t().expires??null),p=()=>n().trim()===t().description&&!d()&&!f(),m=async t=>{t.preventDefault(),!c()||p()||e.busy||await e.onSubmit({type:`describe_flag`,project:e.project,sha:e.data.sha,flag:e.flag,description:n().trim(),...d()?{lifetime:l()}:{},...f()?{expires:u()}:{}})&&e.onClose()};return H(Ys,{get title(){return Z(`describe.title`,{flag:e.flag})},get description(){var t=qc(),n=t.firstChild,r=n.nextSibling;return Y(t,()=>e.project,n),Y(t,()=>e.flag,r),t},get onClose(){return e.onClose},get children(){var t=Kc(),l=t.firstChild,u=l.nextSibling,d=u.nextSibling;return t.addEventListener(`submit`,m),Y(t,H(ec,{get label(){return Z(`create.description`)},get value(){return n()},maxlength:300,onInput:r,get error(){return K(()=>n().trim().length>=1&&n().length<=300)()?void 0:Z(`create.descriptionInvalid`)}}),l),Y(t,H(il,{get lifetime(){return i()},onLifetime:a,get expires(){return o()},onExpires:s,get error(){return K(()=>!!al(i(),o()))()?void 0:Z(`lifetime.expiresInvalid`)}}),u),Y(t,H(Xs,{get confirm(){return Z(`describe.submit`)},get onCancel(){return e.onClose},get disabled(){return!c()||p()||e.busy}}),d),t}})}function ll(e){let[t,n]=V(``),r=()=>e.data.environments.filter(t=>e.data.flags[e.flag].states[t].enabled),i=async n=>{n.preventDefault(),r().length>0||t()!==e.flag||e.busy||await e.onSubmit({type:`delete_flag`,project:e.project,sha:e.data.sha,flag:e.flag})&&e.onClose()};return H(Ys,{get title(){return Z(`delete.title`,{flag:e.flag})},danger:!0,get onClose(){return e.onClose},get children(){var a=Jc(),o=a.firstChild,s=o.nextSibling;return a.addEventListener(`submit`,i),Y(a,(()=>{var i=K(()=>r().length===0);return()=>i()?[(()=>{var t=Yc();return Y(t,()=>Z(`delete.warn`,{project:e.project})),t})(),H(ec,{get label(){return Z(`delete.typeName`,{flag:e.flag})},mono:!0,get value(){return t()},onInput:n})]:(()=>{var e=Xc();return Y(e,()=>Z(`delete.blocked`,{environments:r().join(`, `)})),e})()})(),o),Y(a,H(Xs,{get confirm(){return Z(`delete.submit`)},get onCancel(){return e.onClose},danger:!0,get disabled(){return r().length>0||t()!==e.flag||e.busy}}),s),a}})}function ul(e){let[t,n]=V(``),[r,i]=V(!1),a=()=>$a.test(t())&&!e.existing.includes(t()),o=async n=>{n.preventDefault(),i(!0),a()&&!e.busy&&await e.onSubmit({type:`create_project`,project:t()})&&e.onClose()};return H(Ys,{get title(){return Z(`create.projectTitle`)},get onClose(){return e.onClose},get children(){var i=Kc(),s=i.firstChild,c=s.nextSibling,l=c.nextSibling;return i.addEventListener(`submit`,o),Y(i,H($s,{get title(){return Z(`create.projectNotice`)},get icon(){return H(ys,{size:18})}}),s),Y(i,H(ec,{get label(){return Z(`create.projectName`)},get hint(){return Z(`create.projectHint`)},mono:!0,get value(){return t()},onInput:n,get error(){return K(()=>!(!r()||a()))()?Z(`create.projectInvalid`):void 0}}),c),Y(i,H(Xs,{get confirm(){return Z(`create.projectSubmit`)},get onCancel(){return e.onClose},get disabled(){return e.busy}}),l),i}})}function dl(e){return H(Ys,{get title(){return Z(`fallback.title`)},get onClose(){return e.onClose},get children(){var t=Zc(),n=t.firstChild,r=n.nextSibling;return t.addEventListener(`submit`,t=>{t.preventDefault(),e.onAccept()}),Y(n,()=>Z(`fallback.body`)),Y(r,()=>Z(`fallback.untouched`)),Y(t,H(Xs,{get confirm(){return Z(`fallback.submit`)},get onCancel(){return e.onClose}}),null),t}})}function fl(e){let[t,n]=V(void 0),[r,i]=V(void 0);e.load().then(n,()=>i(Z(`pull.loadFailed`)));let a=()=>(t()?.environments??[]).filter(t=>ic(e.environments,t)),o=()=>Z(e.action===`accept`?`pull.acceptTitle`:e.action===`discard`?`pull.discardTitle`:`pull.updateTitle`,{number:e.pr.number}),s=async n=>{n.preventDefault(),e.busy||!t()&&e.action!==`discard`||await e.onConfirm()};return H(Ys,{get title(){return o()},get description(){var t=$c();return Y(t,()=>e.pr.title),t},get danger(){return e.action===`discard`},get onClose(){return e.onClose},get children(){var n=Qc(),i=n.firstChild,o=i.nextSibling,c=o.nextSibling,l=c.nextSibling;return n.addEventListener(`submit`,s),Y(n,(()=>{var n=K(()=>!!t());return()=>n()?(()=>{var n=Yc();return Y(n,(()=>{var n=K(()=>t().environments.length>0);return()=>n()?Z(e.action===`discard`?`pull.discardEnvironments`:`pull.environments`,{environments:t().environments.join(`, `)}):Z(`pull.noEnvironments`)})()),n})():(()=>{var e=el();return Y(e,()=>r()??Z(`pull.loading`)),e})()})(),i),Y(n,(()=>{var t=K(()=>e.action!==`discard`&&a().length>0);return()=>t()?H($s,{tone:`warning`,get title(){return Z(`pull.productionTitle`)},get icon(){return H(bs,{size:18})},get children(){return Z(`pull.productionBody`,{environments:a().join(`, `)})}}):void 0})(),o),Y(n,(()=>{var n=K(()=>!(e.action!==`accept`||t()?.mergeable!==!1&&!e.pr.conflicting));return()=>n()?(()=>{var e=tl();return Y(e,()=>Z(`pull.willUpdate`)),e})():void 0})(),c),Y(c,()=>Z(e.action===`accept`?`pull.acceptBody`:e.action===`discard`?`pull.discardBody`:`pull.updateBody`)),Y(n,H(Xs,{get confirm(){return Z(e.action===`accept`?`pull.acceptSubmit`:e.action===`discard`?`pull.discardSubmit`:`pull.updateSubmit`)},get onCancel(){return e.onClose},get danger(){return e.action===`discard`},get disabled(){return e.busy||e.action!==`discard`&&!t()}}),l),n}})}Qi([`input`]);function pl(e){return Z(e===1?`flags.one`:`flags.other`,{count:e})}function ml(e){return Z(e===1?`keys.one`:`keys.other`,{count:e})}var hl=q(`<svg class=sw-meter aria-hidden=true viewBox="0 0 100 4"preserveAspectRatio=none><rect class=sw-meter__track width=100 height=4></rect><rect class=sw-meter__fill height=4>`),gl=q(`<li class=sw-env><div class=sw-env__row><span class=sw-env__name><!><!></span></div><!><!>`),_l=q(`<button type=button class=sw-pct>`),vl=q(`<span class=sw-env__readonly><span class=sw-env__state>`),yl=q(`<span class=sw-pct__value>%`),bl=q(`<span class=sw-pct__value>`),xl=q(`<span class=sw-env__pct>%`),Sl=q(`<span class="sw-env__pct sw-mono">`),Cl=q(`<div class=sw-env__meta><span class=sw-chip>`),wl=q(`<div class=sw-env__meta><!><!><!><!>`),Tl=q(`<span class=sw-chip>`),El=q(`<div class=sw-menu><button type=button class=sw-iconbtn aria-haspopup=menu>`),Dl=q(`<div role=menu class=sw-menu__list><button type=button role=menuitem class=sw-menu__item><!><!></button><button type=button role=menuitem class=sw-menu__item data-danger=true><!><!>`),Ol=q(`<p class=sw-flag__badges><!><!><!>`),kl=q(`<span class=sw-badge>`),Al=q(`<span class=sw-badge data-finding=expired>`),jl=q(`<span class=sw-badge data-finding=ready_to_remove>`),Ml=q(`<div class=sw-segments><p class=sw-hint></p><ul class=sw-segments__list>`),Nl=q(`<li class=sw-segments__item><span class=sw-chip></span><span class=sw-hint>`),Pl=q(`<span class=sw-hint>`),Fl=q(`<li class=sw-flag><div class=sw-flag__main><h3 class=sw-flag__name></h3><p class=sw-flag__desc></p><!><!></div><ul class=sw-envs></ul><div class=sw-flag__menu>`),Il=q(`<section class=sw-project><div class=sw-project__head><h2 class=sw-project__name></h2><span class=sw-hint></span></div><div class=sw-table><!><!>`),Ll=q(`<div class=sw-table__head aria-hidden=true><span class=sw-col-flag></span><span class=sw-col-menu>`),Rl=q(`<span class=sw-col-env><!><!>`),zl=q(`<ul class=sw-flags>`),Bl=q(`<div class=sw-empty-flags><p class=sw-hint>`);function Vl(e){var t=hl(),n=t.firstChild.nextSibling;return G(()=>e.value,e=>{J(n,`width`,e)}),t}function Hl(e){let t=()=>e.state.enabled?e.state.rollout:0,n=t=>({kind:`change`,project:e.project,flag:e.flag,environment:e.env,enabled:t});var r=gl(),i=r.firstChild,a=i.firstChild,o=a.firstChild,s=o.nextSibling,c=i.nextSibling,l=c.nextSibling;return Y(a,(()=>{var t=K(()=>!!e.serious);return()=>t()?H(Cs,{size:13}):void 0})(),o),Y(a,()=>e.env,s),Y(i,(()=>{var r=K(()=>!!e.canPush);return()=>r()?[(()=>{var r=_l();return r._$$click=()=>e.open(n(e.state.enabled)),Y(r,(()=>{var n=K(()=>!e.multivariate);return()=>n()?[H(Vl,{get value(){return t()}}),(()=>{var t=yl(),n=t.firstChild;return Y(t,()=>e.state.rollout,n),t})()]:(()=>{var t=bl();return Y(t,()=>Ac(e.state)),t})()})()),G(()=>({e:e.state.enabled?`true`:`false`,t:e.multivariate?`true`:void 0,a:!e.enabledActions,o:e.multivariate?Z(`flag.variantRule`,{rule:Ac(e.state)}):Z(`flag.rollout`,{percent:e.state.rollout}),i:`${Z(`flag.change`)} ${e.flag} / ${e.env} (${e.multivariate?Ac(e.state):`${e.state.rollout}%`})`}),({e,t,a:n,o:i,i:a},o)=>{e!==o?.e&&J(r,`data-on`,e),t!==o?.t&&J(r,`data-variant`,t),n!==o?.a&&J(r,`disabled`,n),i!==o?.o&&J(r,`title`,i),a!==o?.i&&J(r,`aria-label`,a)}),r})(),H(Qs,{get on(){return e.state.enabled},get label(){return`${e.flag} / ${e.env}: ${e.state.enabled?Z(`flag.on`):Z(`flag.off`)}`},get disabled(){return!e.enabledActions},onToggle:()=>e.open(n(!e.state.enabled))})]:(()=>{var n=vl(),r=n.firstChild;return Y(n,(()=>{var n=K(()=>!e.multivariate);return()=>n()?[H(Vl,{get value(){return t()}}),(()=>{var t=xl(),n=t.firstChild;return Y(t,()=>e.state.rollout,n),t})()]:(()=>{var t=Sl();return Y(t,()=>Ac(e.state)),t})()})(),r),Y(r,(()=>{var t=K(()=>!!e.state.enabled);return()=>t()?Z(`flag.on`):Z(`flag.off`)})()),G(()=>e.state.enabled?`true`:`false`,e=>{J(r,`data-on`,e)}),n})()})(),null),Y(r,(()=>{var t=K(()=>jc(e.state)>0);return()=>t()?(()=>{var t=Cl(),n=t.firstChild;return Y(n,()=>Z(`chip.targets`,{count:jc(e.state)})),G(()=>Z(`flag.targets`,{count:jc(e.state)}),e=>{J(n,`title`,e)}),t})():void 0})(),c),Y(r,(()=>{var t=K(()=>!!(e.state.allow||e.state.deny||e.state.allowSegments||e.state.denySegments));return()=>t()?(()=>{var t=wl(),n=t.firstChild,r=n.nextSibling,i=r.nextSibling,a=i.nextSibling;return Y(t,(()=>{var t=K(()=>!!e.state.allow);return()=>t()?(()=>{var t=Tl();return Y(t,()=>Z(`chip.allow`,{count:e.state.allow})),G(()=>Z(`flag.allow`,{count:e.state.allow}),e=>{J(t,`title`,e)}),t})():void 0})(),n),Y(t,(()=>{var t=K(()=>!!e.state.deny);return()=>t()?(()=>{var t=Tl();return Y(t,()=>Z(`chip.deny`,{count:e.state.deny})),G(()=>Z(`flag.deny`,{count:e.state.deny}),e=>{J(t,`title`,e)}),t})():void 0})(),r),Y(t,H(U,{get each(){return e.state.allowSegments??[]},children:e=>(()=>{var t=Tl();return Y(t,`@${e}`),G(()=>Z(`flag.segmentAllow`,{name:e}),e=>{J(t,`title`,e)}),t})()}),i),Y(t,H(U,{get each(){return e.state.denySegments??[]},children:e=>(()=>{var t=Tl();return Y(t,`@${e}`),G(()=>Z(`flag.segmentDeny`,{name:e}),e=>{J(t,`title`,e)}),t})()}),a),t})():void 0})(),l),G(()=>e.serious?`true`:void 0,e=>{J(r,`data-serious`,e)}),r}function Ul(e){let[t,n]=V(!1),r=Oi(),i,a,o=()=>[...i.querySelectorAll(`[role="menuitem"]`)],s=e=>{n(!1),e&&a.focus()},c=()=>{n(!0),queueMicrotask(()=>o()[0]?.focus())},l=e=>{let t=o();t[(t.indexOf(document.activeElement)+e+t.length)%t.length]?.focus()};var u=El(),d=u.firstChild;u._$$keydown=e=>{e.key===`Escape`&&t()?(e.preventDefault(),s(!0)):e.key===`ArrowDown`&&t()?(e.preventDefault(),l(1)):e.key===`ArrowUp`&&t()?(e.preventDefault(),l(-1)):e.key===`Tab`&&t()&&n(!1)},u._$$focusout=e=>{i.contains(e.relatedTarget)||n(!1)};var f=i;typeof f==`function`||Array.isArray(f)?Da(()=>f,u):i=u,d._$$click=()=>t()?s(!1):c();var p=a;return typeof p==`function`||Array.isArray(p)?Da(()=>p,d):a=d,Y(d,H(ms,{size:18})),Y(u,(()=>{var n=K(()=>!!t());return()=>n()?(()=>{var t=Dl(),n=t.firstChild,i=n.firstChild,a=i.nextSibling,o=n.nextSibling,c=o.firstChild,l=c.nextSibling;return J(t,`id`,r),n._$$click=()=>(s(!1),e.open(`describe`)),Y(n,H(Ts,{size:16}),i),Y(n,()=>Z(`flag.edit`),a),o._$$click=()=>(s(!1),e.open(`delete`)),Y(o,H(Es,{size:16}),c),Y(o,()=>Z(`flag.delete`),l),G(()=>Z(`flag.actions`,{flag:e.flag}),e=>{J(t,`aria-label`,e)}),t})():void 0})(),null),G(()=>({e:Z(`flag.actions`,{flag:e.flag}),t:Z(`flag.actions`,{flag:e.flag}),a:t()?`true`:`false`,o:t()?r:void 0,i:e.disabled}),({e,t,a:n,o:r,i},a)=>{e!==a?.e&&J(d,`aria-label`,e),t!==a?.t&&J(d,`title`,t),n!==a?.a&&J(d,`aria-expanded`,n),r!==a?.o&&J(d,`aria-controls`,r),i!==a?.i&&J(d,`disabled`,i)}),u}function Wl(e){return K(()=>K(()=>!!(e.flag.lifetime||e.flag.findings.length>0))()?(()=>{var t=Ol(),n=t.firstChild,r=n.nextSibling,i=r.nextSibling;return Y(t,(()=>{var t=K(()=>!!e.flag.lifetime);return()=>t()?(()=>{var t=kl();return Y(t,(()=>{var t=K(()=>e.flag.lifetime===`permanent`);return()=>t()?Z(`badge.permanent`):K(()=>!!e.flag.expires)()?Z(`badge.temporaryUntil`,{date:e.flag.expires}):Z(`badge.temporary`)})()),G(()=>e.flag.lifetime,e=>{J(t,`data-lifetime`,e)}),t})():void 0})(),n),Y(t,(()=>{var t=K(()=>!!e.flag.findings.includes(`expired`));return()=>t()?(()=>{var e=Al();return Y(e,()=>Z(`badge.expired`)),e})():void 0})(),r),Y(t,(()=>{var t=K(()=>!!e.flag.findings.includes(`ready_to_remove`));return()=>t()?(()=>{var e=jl();return Y(e,()=>Z(`badge.readyToRemove`)),e})():void 0})(),i),t})():void 0)}function Gl(e){var t=Ml(),n=t.firstChild,r=n.nextSibling;return Y(n,()=>Z(`segments.title`)),Y(r,H(U,{get each(){return Object.keys(e.segments).sort()},children:t=>(()=>{var n=Nl(),r=n.firstChild,i=r.nextSibling;return Y(r,`@${t}`),Y(i,()=>ml(e.segments[t].keys)),Y(n,(()=>{var n=K(()=>!e.segments[t].used);return()=>n()?(()=>{var e=Pl();return Y(e,()=>Z(`segments.unused`)),e})():void 0})(),null),G(()=>e.segments[t].description,e=>{J(n,`title`,e)}),n})()})),t}function Kl(e){let t=()=>e.state.projects[e.project],n=()=>t().flags[e.flag],r=()=>e.state.canPush&&!e.store.busy();var i=Fl(),a=i.firstChild,o=a.firstChild,s=o.nextSibling,c=s.nextSibling,l=c.nextSibling,u=a.nextSibling,d=u.nextSibling;return Y(o,()=>e.flag),Y(s,()=>n().description),Y(a,H(Wl,{get flag(){return n()}}),c),Y(a,H(Mc,{get flag(){return n()}}),l),Y(u,H(U,{get each(){return t().environments},children:t=>H(Hl,{get project(){return e.project},get flag(){return e.flag},env:t,get state(){return n().states[t]},get serious(){return ic(e.state.environments,t)},get multivariate(){return n().type!==void 0},get canPush(){return e.state.canPush},get enabledActions(){return r()},get open(){return e.open}})})),Y(d,(()=>{var t=K(()=>!!e.state.canPush);return()=>t()?H(Ul,{get flag(){return e.flag},get disabled(){return e.store.busy()},open:t=>e.open({kind:t,project:e.project,flag:e.flag})}):void 0})()),i}function ql(e){let t=()=>`p-${e.view.project}`,n=()=>e.state.projects[e.view.project].environments;var r=Il(),i=r.firstChild,a=i.firstChild,o=a.nextSibling,s=i.nextSibling,c=s.firstChild,l=c.nextSibling;return Y(a,()=>e.view.project),Y(o,(()=>{var t=K(()=>e.view.flags.length===e.view.total);return()=>t()?pl(e.view.total):Z(`project.flagsOf`,{count:e.view.flags.length,total:e.view.total})})()),Y(r,H(W,{get when(){return e.state.projects[e.view.project].segments},children:e=>H(Gl,{get segments(){return e()}})}),s),Y(s,(()=>{var t=K(()=>e.view.total>0);return()=>t()?(()=>{var t=Ll(),r=t.firstChild,i=r.nextSibling;return Y(r,()=>Z(`table.flag`)),Y(t,H(U,{get each(){return n()},children:t=>(()=>{var n=Rl(),r=n.firstChild,i=r.nextSibling;return Y(n,(()=>{var n=K(()=>!!ic(e.state.environments,t));return()=>n()?H(Cs,{size:12}):void 0})(),r),Y(n,t,i),G(()=>ic(e.state.environments,t)?`true`:void 0,e=>{J(n,`data-serious`,e)}),n})()}),i),t})():void 0})(),c),Y(s,(()=>{var t=K(()=>e.view.total>0);return()=>t()?(()=>{var t=zl();return Y(t,H(U,{get each(){return e.view.flags},children:t=>H(Kl,{get store(){return e.store},get state(){return e.state},get project(){return e.view.project},flag:t,get open(){return e.open}})})),t})():(()=>{var t=Bl(),n=t.firstChild;return Y(n,()=>Z(`state.empty`)),Y(t,(()=>{var t=K(()=>!!e.state.canPush);return()=>t()?H(X,{variant:`outline`,get disabled(){return e.store.busy()},onClick:()=>e.open({kind:`createFlag`,project:e.view.project}),get children(){return[H(ps,{size:16}),K(()=>Z(`flag.new`))]}}):void 0})(),null),t})()})(),l),G(()=>({e:t(),t:t()}),({e,t},n)=>{e!==n?.e&&J(r,`aria-labelledby`,e),t!==n?.t&&J(a,`id`,t)}),r}Qi([`click`,`focusout`,`keydown`]);var Jl=q(`<section class=sw-card aria-labelledby=sw-prs-title><div class=sw-card__head><h2 id=sw-prs-title class=sw-card__title><!><!></h2><span class=sw-card__count>`),Yl=q(`<ul class=sw-prs>`),Xl=q(`<p class=sw-card__empty>`),Zl=q(`<li><a class=sw-pr target=_blank rel="noopener noreferrer"><span class=sw-pr__avatar aria-hidden=true></span><span class=sw-pr__text><span class=sw-pr__title></span><span class=sw-pr__meta><span class=sw-mono>#</span> `),Ql=q(`<div class=sw-pr__actions role=group><!><!><!><!>`),$l=q(`<span class=sw-pr__conflict><!><!>`),eu=q(`<section class="sw-card sw-rev"><div class=sw-rev__row><span class=sw-rev__label></span><a class=sw-rev__sha target=_blank rel="noopener noreferrer"><!><!></a></div><div class=sw-rev__row><span class=sw-rev__label></span><span class=sw-rev__sha></span></div><div class=sw-rev__row><span class=sw-rev__label>`),tu=q(`<span class=sw-dot aria-hidden=true>`),nu=q(`<span class=sw-sr>`),ru=q(`<span class=sw-rev__unknown>`);function iu(e){var t=Jl(),n=t.firstChild.firstChild,r=n.firstChild,i=r.nextSibling,a=n.nextSibling;return Y(n,H(ys,{size:16}),r),Y(n,()=>Z(`pr.title`),i),Y(a,()=>e.items.length),Y(t,(()=>{var t=K(()=>e.items.length>0);return()=>t()?(()=>{var t=Yl();return Y(t,H(U,{get each(){return e.items},children:t=>(()=>{var n=Zl(),r=n.firstChild,i=r.firstChild,a=i.nextSibling.firstChild,o=a.nextSibling,s=o.firstChild,c=O();return Y(i,()=>t.author.slice(0,1)),Y(a,()=>t.title),Y(s,()=>t.number,null),Y(o,()=>Z(`pr.by`,{author:t.author}),null),Y(r,H(ws,{size:14,class:`sw-pr__icon`}),null),Y(n,(()=>{var n=K(()=>!!e.canPush);return()=>n()?(()=>{var n=Ql(),r=n.firstChild,i=r.nextSibling,a=i.nextSibling,o=a.nextSibling;return Y(n,(()=>{var e=K(()=>!!t.conflicting);return()=>e()?(()=>{var e=$l(),t=e.firstChild,n=t.nextSibling;return Y(e,H(bs,{size:14}),t),Y(e,()=>Z(`pr.conflicting`),n),e})():void 0})(),r),Y(n,H(X,{variant:`solid`,get disabled(){return e.busy},onClick:()=>e.onAction(`accept`,t),get children(){return Z(`pr.accept`)}}),i),Y(n,(()=>{var n=K(()=>!!t.conflicting);return()=>n()?H(X,{variant:`outline`,get disabled(){return e.busy},onClick:()=>e.onAction(`update`,t),get children(){return Z(`pr.update`)}}):void 0})(),a),Y(n,H(X,{variant:`outline`,get disabled(){return e.busy},onClick:()=>e.onAction(`discard`,t),get children(){return Z(`pr.discard`)}}),o),G(()=>Z(`pr.actionsFor`,{number:t.number}),e=>{J(n,`aria-label`,e)}),n})():void 0})(),null),G(()=>t.url,e=>{J(r,`href`,e),fa(r,c)}),n})()})),t})():(()=>{var e=Xl();return Y(e,()=>Z(`pr.none`)),e})()})(),null),t}function au(e){let t=()=>e.live===e.revision;var n=eu(),r=n.firstChild,i=r.firstChild,a=i.nextSibling,o=a.firstChild,s=o.nextSibling,c=r.nextSibling,l=c.firstChild,u=l.nextSibling,d=c.nextSibling,f=d.firstChild,p=O();return Y(i,()=>Z(`rev.showing`)),Y(a,H(vs,{size:14}),o),Y(a,()=>e.revision.slice(0,7),s),Y(l,()=>Z(`rev.live`)),Y(u,(()=>{var n=K(()=>!!e.live);return()=>n()?[(()=>{var e=tu();return G(()=>t()?`true`:`false`,t=>{J(e,`data-synced`,t)}),e})(),K(()=>e.live.slice(0,7)),(()=>{var e=nu();return Y(e,(()=>{var e=K(()=>!!t());return()=>e()?Z(`rev.same`):Z(`rev.behind`)})()),e})()]:(()=>{var e=ru();return Y(e,()=>Z(`rev.unknown`)),e})()})()),Y(f,()=>e.repository),Y(d,H(Zs,{get label(){return Z(`state.reload`)},get onClick(){return e.onReload},get children(){return H(Ms,{size:16})}}),null),G(()=>({e:Z(`rev.title`),t:`https://github.com/${e.repository}/commit/${e.revision}`}),({e,t},r)=>{e!==r?.e&&J(n,`aria-label`,e),t!==r?.t&&J(a,`href`,t),fa(a,p)}),n}var ou=[`commit`,`deploy`,`live`],su={committing:0,waitingDeploy:1,deploying:1,propagating:2,live:3,failed:1,timeout:2};function cu(e){if(e.route===`pull_request`||e.step===`opened`||e.step===`closed`||e.step===`updated`)return;let t=su[e.step];return ou.map((n,r)=>({key:n,state:r<t?`done`:r>t?`todo`:e.step===`failed`?`failed`:`current`}))}function lu(e){return e.step===`failed`?`danger`:e.step===`timeout`?`warning`:e.step===`live`?`ok`:`neutral`}var uu=q(`<ol class=sw-steps>`),du=q(`<li class=sw-step><span class=sw-step__bar></span><span class=sw-step__label><!><!><span class=sw-sr>`),fu=q(`<span class=sw-step__run>`),pu=q(`<div class=sw-statuscard><div class=sw-statuscard__head><span class=sw-statuscard__icon aria-hidden=true></span><div class=sw-statuscard__text><p class=sw-statuscard__title></p></div></div><!><!>`),mu=q(`<span class=sw-pulse>`),hu=q(`<p class="sw-statuscard__sub sw-mono">`),gu=q(`<div class=sw-statuscard__links><!><!>`),_u=q(`<a target=_blank rel="noopener noreferrer"><!><!>`),vu={committing:`status.committing`,waitingDeploy:`status.waitingDeploy`,deploying:`status.deploying`,propagating:`status.propagating`,live:`status.live`,failed:`status.failed`,timeout:`status.timeout`,opened:`status.pullRequest`,closed:`status.discarded`,updated:`status.updated`},yu={commit:`status.stepCommit`,deploy:`status.stepDeploy`,live:`status.stepLive`};function bu(e){return H(W,{get when(){return cu(e.status)},children:e=>(()=>{var t=uu();return Y(t,H(U,{get each(){return e()},children:e=>(()=>{var t=du(),n=t.firstChild,r=n.nextSibling,i=r.firstChild,a=i.nextSibling,o=a.nextSibling;return Y(n,(()=>{var t=K(()=>e.state===`current`);return()=>t()?fu():void 0})()),Y(r,(()=>{var t=K(()=>e.state===`done`);return()=>t()?H(hs,{size:12}):void 0})(),i),Y(r,(()=>{var t=K(()=>e.state===`failed`);return()=>t()?H(gs,{size:12}):void 0})(),a),Y(r,()=>Z(yu[e.key]),o),Y(o,(()=>{var t=K(()=>e.state===`done`);return()=>t()?` ${Z(`status.done`)}`:K(()=>e.state===`current`)()?` ${Z(`status.inProgress`)}`:K(()=>e.state===`failed`)()?` ${Z(`status.failedStep`)}`:``})()),G(()=>e.state,e=>{J(t,`data-state`,e)}),t})()})),G(()=>Z(`status.stepsLabel`),e=>{J(t,`aria-label`,e)}),t})()})}function xu(e){let t=()=>lu(e.status);var n=pu(),r=n.firstChild,i=r.firstChild,a=i.nextSibling,o=a.firstChild,s=r.nextSibling,c=s.nextSibling;return Y(i,(()=>{var n=K(()=>t()===`ok`);return()=>n()?H(hs,{size:13}):K(()=>t()===`danger`||t()===`warning`)()?H(bs,{size:18}):K(()=>e.status.step===`opened`||e.status.step===`closed`||e.status.step===`updated`)()?H(ys,{size:18}):mu()})()),Y(o,()=>Z(vu[e.status.step],{number:e.status.pullRequest?.number??0})),Y(a,(()=>{var t=K(()=>!!e.status.sha);return()=>t()?(()=>{var t=hu();return Y(t,()=>Z(`status.committed`,{sha:e.status.sha.slice(0,7)})),t})():void 0})(),null),Y(r,H(Zs,{get label(){return Z(`status.dismiss`)},get onClick(){return e.onDismiss},get children(){return H(gs,{size:16})}}),null),Y(n,H(bu,{get status(){return e.status}}),s),Y(n,(()=>{var t=K(()=>!!(e.status.pullRequest||e.status.runUrl));return()=>t()?(()=>{var t=gu(),n=t.firstChild,r=n.nextSibling;return Y(t,H(W,{get when(){return e.status.pullRequest},children:e=>(()=>{var t=_u(),n=t.firstChild,r=n.nextSibling,i=O();return Y(t,()=>Z(`status.viewPullRequest`),n),Y(t,H(ws,{size:14}),r),G(()=>e().url,e=>{J(t,`href`,e),fa(t,i)}),t})()}),n),Y(t,H(W,{get when(){return e.status.runUrl},children:e=>(()=>{var t=_u(),n=t.firstChild,r=n.nextSibling,i=O();return Y(t,()=>Z(`status.viewRun`),n),Y(t,H(ws,{size:14}),r),G(()=>e(),e=>{J(t,`href`,e),fa(t,i)}),t})()}),r),t})():void 0})(),c),G(()=>({e:t(),t:e.status.step}),({e,t},r)=>{e!==r?.e&&J(n,`data-tone`,e),t!==r?.t&&J(n,`data-step`,t)}),n}var Su=q(`<ul class=sw-problems>`),Cu=q(`<li>`),wu=q(`<div role=alert class=sw-state><span class=sw-state__icon></span><p class=sw-state__title></p><!><!>`),Tu=q(`<p class=sw-state__text>`),Eu=q(`<div class=sw-state data-dashed=true><p class=sw-state__title></p><p class=sw-state__text>`),Du=q(`<div class=sw-state data-dashed=true><p class=sw-state__text>`),Ou=q(`<div class=sw-loading role=status aria-busy=true><span class=sw-sr></span><div class="sw-skeleton sw-skeleton--title"></div><div class="sw-skeleton sw-skeleton--row"></div><div class="sw-skeleton sw-skeleton--row"></div><div class="sw-skeleton sw-skeleton--row">`);function ku(){return H($s,{get title(){return Z(`state.readOnlyTitle`)},role:`note`,get icon(){return H(Ss,{size:18})},get children(){return Z(`state.readOnly`)}})}function Au(e){return H($s,{tone:`danger`,get title(){return Z(`state.invalidTitle`)},get icon(){return H(Ns,{size:18})},get children(){var t=Su();return Y(t,H(U,{get each(){return e.items},children:e=>(()=>{var t=Cu();return Y(t,()=>Z(`state.invalidFile`,{file:e.file,problems:e.problems.join(`; `)})),t})()})),t}})}function ju(e){return H($s,{get tone(){return e.conflict?`warning`:`danger`},role:`alert`,get title(){return K(()=>!!e.conflict)()?Z(`conflict.title`):Z(`error.title`)},get action(){return H(X,{variant:`outline`,get onClick(){return e.onDismiss},get children(){return Z(`status.dismiss`)}})},get children(){return e.text}})}function Mu(e){var t=wu(),n=t.firstChild,r=n.nextSibling,i=r.nextSibling,a=i.nextSibling;return Y(n,H(js,{size:24})),Y(r,()=>Z(`state.loadErrorTitle`)),Y(t,(()=>{var t=K(()=>!!e.text);return()=>t()?(()=>{var t=Tu();return Y(t,()=>e.text),t})():void 0})(),i),Y(t,H(X,{variant:`outline`,get onClick(){return e.onRetry},get children(){return[H(Ms,{size:16}),K(()=>Z(`state.retry`))]}}),a),t}function Nu(e){var t=Eu(),n=t.firstChild,r=n.nextSibling;return Y(n,()=>Z(`state.noProjectsTitle`)),Y(r,()=>Z(`state.noProjects`)),Y(t,(()=>{var t=K(()=>!!e.canPush);return()=>t()?H(X,{variant:`solid`,get disabled(){return e.busy},get onClick(){return e.onNew},get children(){return[H(ps,{size:16}),K(()=>Z(`project.new`))]}}):void 0})(),null),t}function Pu(e){var t=Du(),n=t.firstChild;return Y(n,()=>Z(`toolbar.noResults`)),Y(t,H(X,{variant:`outline`,get onClick(){return e.onClear},get children(){return Z(`toolbar.clear`)}}),null),t}function Fu(){var e=Ou(),t=e.firstChild;return Y(t,()=>Z(`app.loading`)),e}var Iu=q(`<button type=button class=sw-chipbtn>`),Lu=q(`<div class=sw-toolbar><div class=sw-toolbar__top><label class=sw-search><span class=sw-sr></span><input type=search class=sw-input data-icon=true></label></div><div class=sw-toolbar__filters><label class=sw-selectwrap><span class=sw-sr></span><select class="sw-select sw-select--pill"><option value></option></select></label><!><!><!><p class=sw-toolbar__count aria-live=polite>`),Ru=q(`<div class=sw-toolbar__actions>`),zu=q(`<option>`);function Bu(e){var t=Iu();return t._$$click=()=>e.onClick(),Y(t,()=>e.label),G(()=>e.pressed?`true`:`false`,e=>{J(t,`aria-pressed`,e)}),t}function Vu(e){return[H(X,{variant:`outline`,get disabled(){return e.busy},onClick:()=>e.onNewProject(),get children(){return Z(`project.new`)}}),H(X,{variant:`solid`,get disabled(){return e.busy||e.noProjects},onClick:()=>e.onNewFlag(),get children(){return[H(ps,{size:16}),K(()=>Z(`flag.new`))]}})]}function Hu(e){let t=()=>H(Vu,{get busy(){return e.busy},get noProjects(){return e.projects.length===0},get onNewFlag(){return e.onNewFlag},get onNewProject(){return e.onNewProject}});var n=Lu(),r=n.firstChild,i=r.firstChild,a=i.firstChild,o=a.nextSibling,s=r.nextSibling,c=s.firstChild,l=c.firstChild,u=l.nextSibling,d=u.firstChild,f=c.nextSibling,p=f.nextSibling,m=p.nextSibling,h=m.nextSibling;return Y(a,()=>Z(`toolbar.search`)),Y(i,H(fs,{size:16,class:`sw-search__icon`}),o),o._$$input=t=>e.onChange({...e.filters,query:t.currentTarget.value}),Y(r,(()=>{var n=K(()=>!!e.canPush);return()=>n()?(()=>{var e=Ru();return Y(e,t),e})():void 0})(),null),Y(l,()=>Z(`toolbar.project`)),u.addEventListener(`change`,t=>e.onChange({...e.filters,project:t.currentTarget.value})),Y(d,()=>Z(`toolbar.allProjects`)),Y(u,H(U,{get each(){return e.projects},children:t=>(()=>{var n=zu();return n.value=t,Y(n,t),G(()=>e.filters.project===t,e=>{n.selected=e}),n})()}),null),Y(c,H(_s,{size:14,class:`sw-selectwrap__icon`}),null),Y(s,H(Bu,{get pressed(){return e.filters.onInProd},get label(){return Z(`toolbar.onInProd`)},onClick:()=>e.onChange({...e.filters,onInProd:!e.filters.onInProd})}),f),Y(s,H(Bu,{get pressed(){return e.filters.partial},get label(){return Z(`toolbar.partial`)},onClick:()=>e.onChange({...e.filters,partial:!e.filters.partial})}),p),Y(s,H(Bu,{get pressed(){return e.filters.expired},get label(){return Z(`toolbar.expired`)},onClick:()=>e.onChange({...e.filters,expired:!e.filters.expired})}),m),Y(s,H(Bu,{get pressed(){return e.filters.readyToRemove},get label(){return Z(`toolbar.readyToRemove`)},onClick:()=>e.onChange({...e.filters,readyToRemove:!e.filters.readyToRemove})}),h),Y(h,()=>pl(e.count)),G(()=>({e:e.filters.query,t:Z(`toolbar.searchPlaceholder`),a:e.filters.project?`true`:void 0,o:e.filters.project,i:e.filters.project===``,n:Mi()}),({e,t,a:n,o:r,i,n:a},s)=>{e===s?.e&&a||(o.value=e??``),t!==s?.t&&J(o,`placeholder`,t),n!==s?.a&&J(c,`data-active`,n),r===s?.o&&a||sa(u,`value`,r),i===s?.i&&a||(d.selected=i)}),n}Qi([`click`,`input`]);var Uu=q(`<header class=sw-header><div class=sw-header__inner><span class=sw-brand><span class=sw-brand__name></span></span><div class=sw-header__tools><label class=sw-lang><span class=sw-sr></span><select class=sw-lang__select>`),Wu=q(`<span class=sw-header__sep aria-hidden=true>/`),Gu=q(`<a class=sw-header__repo target=_blank rel="noopener noreferrer"><span class=sw-header__repotext>`),Ku=q(`<span class=sw-readonly-badge>`),qu=q(`<option>`),Ju=q(`<span class=sw-user><span class=sw-login>`),Yu=q(`<img class=sw-avatar alt width=28 height=28>`),Xu=q(`<main class=sw-center><div class=sw-signin><h1 class=sw-signin__title></h1><!><!><p class=sw-hint>`),Zu=q(`<p class=sw-callout data-tone=danger role=alert>`),Qu=q(`<p class=sw-callout data-tone=warning role=alert>`),$u=q(`<main class=sw-main><div class=sw-content><h1 class=sw-sr></h1><!><!><!><!></div><aside class=sw-aside><!><!>`),ed=q(`<div class=sw-dock><div class=sw-dock__status role=status aria-live=polite>`),td=q(`<div class=sw-actionbar>`),nd=q(`<main class=sw-center>`);function rd(e){let t=e.store;var n=Uu(),r=n.firstChild,i=r.firstChild,a=i.firstChild,o=i.nextSibling,s=o.firstChild,c=s.firstChild,l=c.nextSibling;return Y(i,H(Fs,{size:22}),a),Y(a,()=>Z(`app.title`)),Y(r,H(W,{get when(){return t.state()},children:e=>[Wu(),(()=>{var t=Gu(),n=t.firstChild,r=O();return Y(t,H(As,{size:14}),n),Y(n,()=>e().repository),G(()=>`https://github.com/${e().repository}`,e=>{J(t,`href`,e),fa(t,r)}),t})(),K(()=>K(()=>!e().canPush)()?(()=>{var e=Ku();return Y(e,()=>Z(`nav.readOnly`)),e})():void 0)]}),o),Y(c,()=>Z(`nav.language`)),Y(s,H(ks,{size:16,class:`sw-lang__icon`}),l),l.addEventListener(`change`,e=>Oo(e.currentTarget.value)),Y(l,H(U,{each:_o,children:e=>(()=>{var t=qu();return t.value=e,Y(t,()=>e.toUpperCase()),G(()=>e===Eo(),e=>{t.selected=e}),t})()})),Y(o,H(W,{get when(){return t.session()},children:e=>[(()=>{var t=Ju(),n=t.firstChild;return Y(t,(()=>{var t=K(()=>!!e().avatarUrl);return()=>t()?(()=>{var t=Yu();return G(()=>e().avatarUrl,e=>{J(t,`src`,e)}),t})():void 0})(),n),Y(n,()=>e().login),G(()=>Z(`nav.signedInAs`,{login:e().login}),e=>{J(t,`title`,e)}),t})(),H(Zs,{get label(){return Z(`nav.signOut`)},onClick:()=>void t.signOut(),get children(){return H(Os,{size:18})}})]}),null),G(()=>({e:Eo(),t:Z(`nav.language`),a:Mi()}),({e,t,a:n},r)=>{e===r?.e&&n||sa(l,`value`,e),t!==r?.t&&J(l,`aria-label`,t)}),n}function id(e){var t=Xu(),n=t.firstChild,r=n.firstChild,i=r.nextSibling,a=i.nextSibling,o=a.nextSibling;return Y(n,H(Fs,{size:32}),r),Y(r,()=>Z(`auth.heading`)),Y(n,(()=>{var t=K(()=>!!e.store.signInFailed());return()=>t()?(()=>{var e=Zu();return Y(e,()=>Z(`auth.failed`)),e})():void 0})(),i),Y(n,H(W,{get when(){return e.store.notice()},children:e=>(()=>{var t=Qu();return Y(t,()=>e().text),t})()}),a),Y(n,H(Qa,{href:ao,variant:`solid`,class:`sw-signin__button`,get children(){return[H(Ps,{size:18}),K(()=>Z(`auth.signIn`))]}}),o),Y(o,()=>Z(`auth.note`)),t}function ad(e){let t=async t=>{let n=await e.store.apply(t);return n||e.close(),n},n=()=>({onClose:e.close,onSubmit:t,busy:e.store.busy()}),r=t=>e.state.projects[t];return[H(W,{get when(){return e.dialog},children:t=>H(Ai,{get children(){return[H(ji,{get when(){return K(()=>t().kind===`change`)()&&t()},children:t=>H(ol,B(()=>n(),{get project(){return t().project},get data(){return r(t().project)},get flag(){return t().flag},get environment(){return t().environment},get enabled(){return t().enabled},get policy(){return e.state.environments[t().environment]??{change:`pull_request`,emergency_off:!1}}}))}),H(ji,{get when(){return K(()=>t().kind===`createFlag`)()&&t()},children:t=>H(sl,B(()=>n(),{get project(){return t().project},get projects(){return e.state.projects}}))}),H(ji,{get when(){return K(()=>t().kind===`describe`)()&&t()},children:e=>H(cl,B(()=>n(),{get project(){return e().project},get data(){return r(e().project)},get flag(){return e().flag}}))}),H(ji,{get when(){return K(()=>t().kind===`delete`)()&&t()},children:e=>H(ll,B(()=>n(),{get project(){return e().project},get data(){return r(e().project)},get flag(){return e().flag}}))}),H(ji,{get when(){return K(()=>t().kind===`pull`)()&&t()},children:t=>H(fl,{get action(){return t().action},get pr(){return t().pr},get environments(){return e.state.environments},load:()=>e.store.previewPull(t().pr),get busy(){return e.store.busy()},get onClose(){return e.close},onConfirm:async()=>{let n=t().pr;await(t().action===`accept`?e.store.acceptPull:t().action===`discard`?e.store.discardPull:e.store.updatePull)(n),e.close()}})}),H(ji,{get when(){return t().kind===`createProject`},get children(){return H(ul,B(()=>n(),{get existing(){return Object.keys(e.state.projects)}}))}})]}})}),K(()=>K(()=>!!e.store.fallback())()?H(dl,{onClose:()=>e.store.dismissFallback(),onAccept:()=>void e.store.acceptFallback()}):void 0)]}function od(e){let[t,n]=V(void 0),[r,i]=V(nc),a=wi(()=>cc(e.state,r())),o=()=>a().reduce((e,t)=>e+t.flags.length,0),s=()=>Object.keys(e.state.projects).sort(),c=()=>{let e=r().project||s()[0];e&&n({kind:`createFlag`,project:e})},l=()=>n({kind:`createProject`});return[(()=>{var t=$u(),u=t.firstChild,d=u.firstChild,f=d.nextSibling,p=f.nextSibling,m=p.nextSibling,h=m.nextSibling,g=u.nextSibling,_=g.firstChild,v=_.nextSibling;return Y(d,()=>Z(`auth.title`)),Y(u,(()=>{var t=K(()=>!e.state.canPush);return()=>t()?H(ku,{}):void 0})(),f),Y(u,(()=>{var t=K(()=>e.state.invalid.length>0);return()=>t()?H(Au,{get items(){return e.state.invalid}}):void 0})(),p),Y(u,H(W,{get when(){return e.store.notice()},children:t=>H(ju,{get text(){return t().text},get conflict(){return t().text===Z(`conflict.message`)},onDismiss:()=>e.store.dismissNotice()})}),m),Y(u,(()=>{var t=K(()=>s().length>0);return()=>t()?[H(Hu,{get filters(){return r()},get projects(){return s()},get count(){return o()},get canPush(){return e.state.canPush},get busy(){return e.store.busy()},onChange:i,onNewFlag:c,onNewProject:l}),H(W,{get when(){return a().length>0},get fallback(){return H(Pu,{onClear:()=>i(nc)})},get children(){return H(U,{get each(){return a()},children:t=>H(ql,{get store(){return e.store},get state(){return e.state},view:t,open:n})})}})]:H(Nu,{get canPush(){return e.state.canPush},get busy(){return e.store.busy()},onNew:l})})(),h),Y(g,H(au,{get repository(){return e.state.repository},get revision(){return e.state.revision},get live(){return e.store.live()},onReload:()=>void e.store.reload()}),_),Y(g,H(iu,{get items(){return e.state.pullRequests},get canPush(){return e.state.canPush},get busy(){return e.store.busy()},onAction:(e,t)=>n({kind:`pull`,action:e,pr:t})}),v),G(()=>Z(`aside.label`),e=>{J(g,`aria-label`,e)}),t})(),(()=>{var t=ed(),n=t.firstChild;return Y(n,H(W,{get when(){return e.store.status()},children:t=>H(xu,{get status(){return t()},onDismiss:()=>e.store.dismissStatus()})})),Y(t,(()=>{var t=K(()=>!!(e.state.canPush&&s().length>0));return()=>t()?(()=>{var t=td();return Y(t,H(Vu,{get busy(){return e.store.busy()},noProjects:!1,onNewFlag:c,onNewProject:l})),t})():void 0})(),null),t})(),H(ad,{get store(){return e.store},get state(){return e.state},get dialog(){return t()},close:()=>n(void 0)})]}function sd(e){let t=e.store;return H(Ya,{mode:`system`,accent:`blue`,shape:`rounded`,class:`sw-app`,get children(){return[H(rd,{store:t}),H(Ai,{get children(){return[H(ji,{get when(){return t.phase()===`loading`},get children(){var e=nd();return Y(e,H(Fu,{})),e}}),H(ji,{get when(){return t.phase()===`signedOut`},get children(){return H(id,{store:t})}}),H(ji,{get when(){return t.phase()===`failed`},get children(){var e=nd();return Y(e,H(Mu,{get text(){return t.notice()?.text},onRetry:()=>void t.init()})),e}}),H(ji,{get when(){return K(()=>t.phase()===`ready`)()&&t.state()},children:e=>H(od,{store:t,get state(){return e()}})})]}})]}})}var $=class extends Error{status;code;problems;fallback;constructor(e,t,n=[],r){super(t),this.status=e,this.code=t,this.problems=n,this.fallback=r}};function cd(e=(e,t)=>fetch(e,t)){let t=Promise.resolve();function n(n,r,i){let a=async()=>{let t={Accept:`application/json`},a={method:n,headers:t,credentials:`same-origin`,cache:`no-store`};n===`POST`&&(t[`Content-Type`]=`application/json`,t[po]=`1`,a.body=JSON.stringify(i??{}));let o;try{o=await e(r,a)}catch{throw new $(0,`network`)}let s=await o.text(),c;try{c=s===``?void 0:JSON.parse(s)}catch{c=void 0}if(!o.ok){let e=c??{};throw new $(o.status,e.error??`internal`,e.problems??[],e.fallback)}return c},o=t.then(a,a);return t=o.catch(()=>void 0),o}return{session:()=>n(`GET`,so),state:()=>n(`GET`,co),change:e=>n(`POST`,lo,e),deploys:e=>n(`GET`,`${uo}?sha=${encodeURIComponent(e)}`),pullPreview:e=>n(`GET`,`${fo}${e}`),pullAction:(e,t,r)=>n(`POST`,`${fo}${t}/${e}`,{sha:r}),health:()=>n(`GET`,io),logout:async()=>{await n(`POST`,oo,{})}}}function ld(e){if(!(e instanceof $))return Z(`error.generic`);switch(e.code){case`forbidden`:return Z(`error.forbidden`);case`invalid`:case`bad_request`:return Z(`error.invalid`,{problems:e.problems.join(`; `)||e.code});case`not_found`:return Z(`error.notFound`);case`upstream`:case`network`:return Z(`error.upstream`);case`branch_protected`:return Z(`error.protected`);case`not_configured`:return Z(`auth.notConfigured`);default:return Z(`error.generic`)}}function ud(e){let{api:t}=e,[n,r]=V(`loading`),[i,a]=V(void 0),[o,s]=V(void 0),[c,l]=V(void 0),[u,d]=V(void 0),[f,p]=V(!1),[m,h]=V(void 0),[g,_]=V(void 0),[v,y]=V(e.authFailed===!0),b=0,x=!1,S=e=>{b++,a(void 0),s(void 0),d(void 0),r(`signedOut`),e&&l({kind:`error`,text:Z(`auth.expired`)})};async function C(){try{let e=await t.health();h(typeof e.revision==`string`?e.revision:void 0)}catch{h(void 0)}}async function w(){try{return s(await t.state()),r(`ready`),C(),!0}catch(e){return e instanceof $&&e.status===401?S(!0):e instanceof $&&e.code===`not_configured`?(y(!1),r(`failed`),l({kind:`error`,text:Z(`auth.notConfigured`)})):(r(o()?`ready`:`failed`),l({kind:`error`,text:Z(`state.loadFailed`,{detail:ld(e)})})),!1}}async function T(n,r){let i=e.pollMs??4e3,a=Date.now()+(e.deployTimeoutMs??6e5),o=e=>{r===b&&d(t=>t&&{...t,...e})};for(o({step:`waitingDeploy`});r===b&&!x;){if(Date.now()>a)return o({step:`timeout`});if(await new Promise(e=>setTimeout(e,i)),r!==b||x)return;try{let e=await t.deploys(n);if(e.live)return C(),o({step:`live`,...e.run?{runUrl:e.run.url}:{}});if(!e.run)o({step:`waitingDeploy`});else if(e.run.status!==`completed`)o({step:`deploying`,runUrl:e.run.url});else if(e.run.conclusion===`success`)o({step:`propagating`,runUrl:e.run.url});else return o({step:`failed`,runUrl:e.run.url})}catch(e){if(e instanceof $&&e.status===401)return S(!0)}}}async function E(e){if(f())return!1;p(!0),l(void 0),_(void 0);let n=++b;d({route:`direct`,step:`committing`});try{let r=await t.change(e);return d(r.route===`pull_request`&&r.pullRequest?{route:`pull_request`,step:`opened`,pullRequest:{number:r.pullRequest.number,url:r.pullRequest.url}}:{route:`direct`,step:`waitingDeploy`,sha:r.commit.sha}),await w(),r.warning===`toggle_workflow`&&l({kind:`info`,text:Z(`workflow.notUpdated`)}),r.route===`direct`&&T(r.commit.sha,n),!0}catch(t){return d(void 0),t instanceof $&&t.status===401?S(!0):t instanceof $&&t.code===`conflict`?(l({kind:`error`,text:Z(`conflict.message`)}),await w()):t instanceof $&&t.code===`branch_protected`?_(e):l({kind:`error`,text:ld(t)}),!1}finally{p(!1)}}async function D(e,n){if(f())return!1;p(!0),l(void 0),_(void 0);let r=++b;d({route:`direct`,step:`committing`});try{let i=await t.pullAction(n,e.number,e.sha);return i.action===`merged`&&i.commit?(d({route:`direct`,step:`waitingDeploy`,sha:i.commit.sha}),await w(),T(i.commit.sha,r)):(d({route:`pull_request`,step:i.action===`closed`?`closed`:`updated`,pullRequest:{number:e.number,url:e.url}}),await w()),!0}catch(e){return d(void 0),e instanceof $&&e.status===401?S(!0):e instanceof $&&e.code===`conflict`?(l({kind:`error`,text:e.problems.length>0?Z(`error.pullConflict`,{problems:e.problems.join(`; `)}):Z(`conflict.message`)}),await w()):(l({kind:`error`,text:ld(e)}),e instanceof $&&e.code===`invalid`&&await w()),!1}finally{p(!1)}}return{phase:n,session:i,state:o,notice:c,status:u,busy:f,live:m,fallback:g,signInFailed:v,async init(){try{a(await t.session())}catch(e){e instanceof $&&e.status===401?r(`signedOut`):e instanceof $&&e.code===`not_configured`?(r(`failed`),l({kind:`error`,text:Z(`auth.notConfigured`)})):(r(`failed`),l({kind:`error`,text:Z(`state.loadFailed`,{detail:ld(e)})}));return}await w()},reload:async()=>void await w(),apply:E,async acceptFallback(){let e=g();return e?(_(void 0),E(e.type===`create_project`?e:{...e,route:`pull_request`})):!1},async previewPull(e){try{return await t.pullPreview(e.number)}catch(e){throw e instanceof $&&e.status===401&&S(!0),e}},acceptPull:e=>D(e,`merge`),discardPull:e=>D(e,`close`),updatePull:e=>D(e,`update`),dismissFallback:()=>_(void 0),dismissNotice:()=>l(void 0),dismissStatus:()=>{b++,d(void 0)},async signOut(){try{await t.logout()}catch{}S(!1)},stop(){x=!0,b++}}}var dd=ud({api:cd(),authFailed:new URLSearchParams(location.search).get(`auth`)===`failed`});document.documentElement.lang=Eo(),location.search&&history.replaceState(null,``,location.pathname),Xi(()=>H(sd,{store:dd}),document.getElementById(`root`)),dd.init();' },
  "/panel/assets/manifest-1a37e453.webmanifest": { contentType: "application/manifest+json; charset=utf-8", body: '{"name":"Switch","short_name":"Switch","description":"Feature flags","start_url":"/","scope":"/","display":"standalone","background_color":"#0f0f0f","theme_color":"#0f0f0f","icons":[{"src":"/panel/assets/icon-192-8d580653.png","sizes":"192x192","type":"image/png","purpose":"any"},{"src":"/panel/assets/icon-512-0842431f.png","sizes":"512x512","type":"image/png","purpose":"any"}]}' },
  "/panel/assets/style-BCGz5X_V.css": { contentType: "text/css; charset=utf-8", body: '.plz-theme{--plz-bg:#0f0f0f;--plz-surface:#1c1c1c;--plz-raised:#333;--plz-line:#333;--plz-text:#d7d7d7;--plz-muted:#c3c3c3;--plz-subtle:#717171;--plz-on-accent:#0f0f0f;--plz-rosewater:#f5e0dc;--plz-flamingo:#f2cdcd;--plz-pink:#f5c2e7;--plz-mauve:#cba6f7;--plz-red:#f38ba8;--plz-maroon:#eba0ac;--plz-orange:#fab387;--plz-yellow:#f9e2af;--plz-green:#a6e3a1;--plz-teal:#94e2d5;--plz-sky:#89dceb;--plz-sapphire:#74c7ec;--plz-blue:#89b4fa;--plz-lavender:#b4befe;--plz-focus:var(--plz-blue);--plz-accent:var(--plz-green);--plz-radius:0;--plz-space-1:4px;--plz-space-2:8px;--plz-space-3:12px;--plz-space-4:16px;--plz-space-6:24px;color:var(--plz-text);background:var(--plz-bg);--lightningcss-light: ;--lightningcss-dark:initial;--lightningcss-light: ;--lightningcss-dark:initial;color-scheme:dark;font-family:system-ui,sans-serif}.plz-theme[data-plz-mode=light]{--plz-bg:#f7f7f9;--plz-surface:#fff;--plz-raised:#f7f7f9;--plz-line:#d0d0d0;--plz-text:#515151;--plz-muted:#606060;--plz-subtle:#909090;--plz-on-accent:#0f0f0f;--lightningcss-light:initial;--lightningcss-dark: ;--lightningcss-light:initial;--lightningcss-dark: ;color-scheme:light}@media (prefers-color-scheme:light){.plz-theme[data-plz-mode=system]{--plz-bg:#f7f7f9;--plz-surface:#fff;--plz-raised:#f7f7f9;--plz-line:#d0d0d0;--plz-text:#515151;--plz-muted:#606060;--plz-subtle:#909090;--plz-on-accent:#0f0f0f;--lightningcss-light:initial;--lightningcss-dark: ;--lightningcss-light:initial;--lightningcss-dark: ;color-scheme:light}}.plz-theme[data-plz-accent=rosewater],.plz-theme [data-plz-accent=rosewater]{--plz-accent:var(--plz-rosewater)}.plz-theme[data-plz-accent=flamingo],.plz-theme [data-plz-accent=flamingo]{--plz-accent:var(--plz-flamingo)}.plz-theme[data-plz-accent=pink],.plz-theme [data-plz-accent=pink]{--plz-accent:var(--plz-pink)}.plz-theme[data-plz-accent=mauve],.plz-theme [data-plz-accent=mauve]{--plz-accent:var(--plz-mauve)}.plz-theme[data-plz-accent=red],.plz-theme [data-plz-accent=red]{--plz-accent:var(--plz-red)}.plz-theme[data-plz-accent=maroon],.plz-theme [data-plz-accent=maroon]{--plz-accent:var(--plz-maroon)}.plz-theme[data-plz-accent=orange],.plz-theme [data-plz-accent=orange]{--plz-accent:var(--plz-orange)}.plz-theme[data-plz-accent=yellow],.plz-theme [data-plz-accent=yellow]{--plz-accent:var(--plz-yellow)}.plz-theme[data-plz-accent=green],.plz-theme [data-plz-accent=green]{--plz-accent:var(--plz-green)}.plz-theme[data-plz-accent=teal],.plz-theme [data-plz-accent=teal]{--plz-accent:var(--plz-teal)}.plz-theme[data-plz-accent=sky],.plz-theme [data-plz-accent=sky]{--plz-accent:var(--plz-sky)}.plz-theme[data-plz-accent=sapphire],.plz-theme [data-plz-accent=sapphire]{--plz-accent:var(--plz-sapphire)}.plz-theme[data-plz-accent=blue],.plz-theme [data-plz-accent=blue]{--plz-accent:var(--plz-blue)}.plz-theme[data-plz-accent=lavender],.plz-theme [data-plz-accent=lavender]{--plz-accent:var(--plz-lavender)}.plz-theme[data-plz-shape=rounded]{--plz-radius:12px}.plz-theme *{box-sizing:border-box}.plz-button{justify-content:center;align-items:center;gap:var(--plz-space-2);border-radius:var(--plz-radius);cursor:pointer;border:1px solid #0000;min-height:44px;padding:10px 16px;font:700 .875rem/1.35 system-ui,sans-serif;transition:background-color .15s,border-color .15s,color .15s;display:inline-flex}.plz-button[href]{text-decoration:none}.plz-button--sm{min-height:40px;padding:8px 12px;font-size:.8125rem}.plz-button--solid{background:var(--plz-accent);border-color:var(--plz-accent);color:var(--plz-on-accent)}.plz-button--outline{border-color:var(--plz-accent);color:var(--plz-accent);background:0 0}.plz-button--ghost{color:var(--plz-text);background:0 0}.plz-button:hover:not(:disabled){filter:brightness(1.1)}.plz-button--ghost:hover:not(:disabled){background:var(--plz-line)}.plz-button:disabled{opacity:.5;cursor:not-allowed}.plz-button:focus-visible,.plz-field__input:focus-visible{outline:2px solid var(--plz-focus);outline-offset:3px}.plz-field{gap:var(--plz-space-2);flex-direction:column;min-width:0;display:flex}.plz-field__label{color:var(--plz-text);font-size:.8125rem;font-weight:700}.plz-field__input{border:1px solid var(--plz-subtle);border-radius:var(--plz-radius);background:var(--plz-bg);width:100%;min-height:44px;color:var(--plz-text);font:inherit;padding:10px 12px}.plz-field__input::placeholder{color:var(--plz-muted)}.plz-field__input[aria-invalid=true]{border-color:var(--plz-red)}.plz-field__input:disabled{opacity:.55;cursor:not-allowed}.plz-field__hint,.plz-field__error{margin:0;font-size:.75rem;line-height:1.5}.plz-field__hint{color:var(--plz-muted)}.plz-field__error{color:var(--plz-red)}.plz-card{border:1px solid var(--plz-line);border-radius:var(--plz-radius);min-width:0;color:var(--plz-text)}.plz-card--base{background:var(--plz-surface)}.plz-card--raised{background:var(--plz-raised)}.plz-card--sm{padding:var(--plz-space-4)}.plz-card--md{padding:var(--plz-space-6)}@media (prefers-reduced-motion:reduce){.plz-button{transition:none}}html,body{margin:0;padding:0}body{background:#0f0f0f}@media (prefers-color-scheme:light){body{background:#f7f7f9}}.sw-app{--sw-bg:var(--plz-bg);--sw-surface:var(--plz-surface);--sw-surface-2:#262626;--sw-fg:var(--plz-text);--sw-fg-muted:var(--plz-muted);--sw-border:var(--plz-line);--sw-border-strong:#717171;--sw-accent:#89b4fa;--sw-accent-fg:#0f0f0f;--sw-accent-subtle:#1f2a40;--sw-on:#a6e3a1;--sw-on-fg:#a6e3a1;--sw-on-subtle:#1c2b1e;--sw-prod-fg:#f9e2af;--sw-prod-subtle:#262218;--sw-prod-border:#6b5a2e;--sw-danger:#f38ba8;--sw-danger-fg:#f5a0b6;--sw-danger-subtle:#33202a;--sw-on-danger:#0f0f0f;--sw-focus:#89b4fa}@media (prefers-color-scheme:light){.sw-app.plz-theme[data-plz-mode=system]{--sw-surface-2:#eeeef2;--sw-border-strong:#8a8a8a;--sw-accent:#1b55b5;--sw-accent-fg:#fff;--sw-accent-subtle:#e6eefb;--sw-on:#2a7a3b;--sw-on-fg:#17692a;--sw-on-subtle:#e5f3e7;--sw-prod-fg:#7a5200;--sw-prod-subtle:#fcf5e3;--sw-prod-border:#d9c07a;--sw-danger:#a3182f;--sw-danger-fg:#a3182f;--sw-danger-subtle:#fceaed;--sw-on-danger:#fff;--sw-focus:#1b55b5}}.sw-app{--sw-space-1:.25rem;--sw-space-2:.5rem;--sw-space-3:.75rem;--sw-space-4:1rem;--sw-space-6:1.5rem;--sw-space-8:2rem;--sw-radius-sm:.25rem;--sw-radius-md:.5rem;--sw-radius-lg:.75rem;--sw-target:2.75rem;--sw-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;--plz-focus:var(--sw-focus);background:var(--sw-bg);min-height:100dvh;color:var(--sw-fg);--lightningcss-light:initial;--lightningcss-dark: ;color-scheme:light dark;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:1rem;line-height:1.5}@media (prefers-color-scheme:dark){.sw-app{--lightningcss-light: ;--lightningcss-dark:initial}}.sw-app *,.sw-app :before,.sw-app :after{box-sizing:border-box}.sw-app :focus-visible{outline:2px solid var(--sw-focus);outline-offset:2px}.sw-sr{clip-path:inset(50%);white-space:nowrap;width:1px;height:1px;position:absolute;overflow:hidden}.sw-mono{font-family:var(--sw-mono)}.sw-hint{color:var(--sw-fg-muted);margin:0;font-size:.875rem}.sw-app h1,.sw-app h2,.sw-app h3,.sw-app p{margin:0}.sw-app ul,.sw-app ol{margin:0;padding:0;list-style:none}.sw-app .plz-button{min-height:var(--sw-target);padding:0 var(--sw-space-4);border-radius:var(--sw-radius-md);gap:var(--sw-space-2);font-size:.875rem;font-weight:500}.sw-app .plz-button--solid{background:var(--sw-accent);border-color:var(--sw-accent);color:var(--sw-accent-fg)}.sw-app .plz-button--solid[data-plz-accent=red]{background:var(--sw-danger);border-color:var(--sw-danger);color:var(--sw-on-danger)}.sw-app .plz-button--outline{background:var(--sw-surface);border:1px solid var(--sw-border-strong);color:var(--sw-fg)}.sw-app .plz-button--outline:hover:not(:disabled){background:var(--sw-surface-2);filter:none}.sw-app .plz-button--ghost{color:var(--sw-fg)}.sw-app .plz-button:disabled{opacity:1;background:var(--sw-surface-2);border-color:var(--sw-border);color:var(--sw-fg-muted)}.sw-iconbtn{width:var(--sw-target);height:var(--sw-target);border-radius:var(--sw-radius-md);color:var(--sw-fg-muted);cursor:pointer;background:0 0;border:0;flex-shrink:0;justify-content:center;align-items:center;padding:0;display:inline-flex}.sw-iconbtn:hover:not(:disabled){background:var(--sw-surface-2);color:var(--sw-fg)}.sw-iconbtn:disabled{opacity:.5;cursor:not-allowed}.sw-header{z-index:20;padding-top:env(safe-area-inset-top);background:var(--sw-surface);border-bottom:1px solid var(--sw-border);position:sticky;top:0}.sw-header__inner{align-items:center;gap:var(--sw-space-2);max-width:72rem;height:3.5rem;padding:0 var(--sw-space-3);margin:0 auto;display:flex}.sw-brand{align-items:center;gap:var(--sw-space-2);font-weight:600;display:flex}.sw-mark__bar{fill:var(--sw-fg)}.sw-mark__knob{fill:var(--sw-surface)}.sw-header__sep,.sw-header__repo,.sw-readonly-badge{display:none}.sw-header__repo{min-width:0;min-height:var(--sw-target);padding:0 var(--sw-space-2);border-radius:var(--sw-radius-md);color:var(--sw-fg-muted);font:.875rem var(--sw-mono);align-items:center;gap:6px;text-decoration:none}.sw-header__repo:hover{color:var(--sw-fg)}.sw-header__repotext{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}.sw-readonly-badge{border:1px solid var(--sw-border-strong);border-radius:var(--sw-radius-sm);color:var(--sw-fg-muted);padding:2px 6px;font-size:.75rem;font-weight:500}.sw-header__tools{align-items:center;gap:var(--sw-space-1);margin-left:auto;display:flex}.sw-lang{min-height:var(--sw-target);border-radius:var(--sw-radius-md);color:var(--sw-fg-muted);align-items:center;display:flex;position:relative}.sw-lang:hover{background:var(--sw-surface-2)}.sw-lang__icon{pointer-events:none;position:absolute;left:10px}.sw-lang__select{min-height:var(--sw-target);border-radius:var(--sw-radius-md);appearance:none;color:var(--sw-fg);font:inherit;cursor:pointer;background:0 0;border:0;padding:0 10px 0 32px;font-size:.875rem}.sw-user{align-items:center;gap:var(--sw-space-2);padding-left:var(--sw-space-1);display:flex}.sw-avatar{border:1px solid var(--sw-border-strong);border-radius:50%;display:block}.sw-login{clip-path:inset(50%);white-space:nowrap;width:1px;height:1px;font-size:.875rem;font-weight:500;position:absolute;overflow:hidden}.sw-main{gap:var(--sw-space-6);max-width:72rem;padding:var(--sw-space-4) var(--sw-space-3) 12rem;grid-template-columns:minmax(0,1fr);margin:0 auto;display:grid}.sw-content{flex-direction:column;gap:1.25rem;min-width:0;display:flex}.sw-aside{gap:var(--sw-space-4);flex-direction:column;display:flex}.sw-center{align-items:center;gap:var(--sw-space-4);padding:var(--sw-space-6) var(--sw-space-3);flex-direction:column;display:flex}.sw-toolbar{gap:var(--sw-space-3);flex-direction:column;display:flex}.sw-toolbar__top{align-items:center;gap:var(--sw-space-2);display:flex}.sw-toolbar__actions{gap:var(--sw-space-2);display:none}.sw-search{flex:1;align-items:center;display:flex;position:relative}.sw-search__icon{color:var(--sw-fg-muted);pointer-events:none;position:absolute;left:12px}.sw-input,.sw-select{width:100%;min-height:var(--sw-target);padding:0 var(--sw-space-3);border:1px solid var(--sw-border-strong);border-radius:var(--sw-radius-md);background:var(--sw-surface);color:var(--sw-fg);font:inherit}.sw-input::placeholder{color:var(--sw-fg-muted);opacity:1}.sw-input[data-icon]{padding-left:2.25rem}.sw-input[data-suffix]{padding-right:2.25rem}.sw-input[data-mono],.sw-select{font-family:var(--sw-mono)}.sw-input[aria-invalid=true]{border-color:var(--sw-danger)}.sw-toolbar__filters{align-items:center;gap:var(--sw-space-2);margin:0 calc(var(--sw-space-3) * -1);padding:0 var(--sw-space-3) var(--sw-space-1);display:flex;overflow-x:auto}.sw-chipbtn{min-height:var(--sw-target);border:1px solid var(--sw-border-strong);background:var(--sw-surface);color:var(--sw-fg-muted);font:inherit;white-space:nowrap;cursor:pointer;border-radius:999px;flex-shrink:0;padding:0 .875rem;font-size:.875rem}.sw-chipbtn:hover{color:var(--sw-fg)}.sw-chipbtn[aria-pressed=true]{border-color:var(--sw-accent);background:var(--sw-accent-subtle);color:var(--sw-fg);font-weight:500}.sw-selectwrap{flex-shrink:0;display:flex;position:relative}.sw-select--pill{appearance:none;width:auto;color:var(--sw-fg-muted);border-radius:999px;padding:0 2rem 0 .875rem;font-family:inherit;font-size:.875rem}.sw-selectwrap[data-active] .sw-select--pill{border-color:var(--sw-accent);background:var(--sw-accent-subtle);color:var(--sw-fg);font-weight:500}.sw-selectwrap__icon{color:var(--sw-fg-muted);pointer-events:none;position:absolute;top:50%;right:12px;transform:translateY(-50%)}.sw-toolbar__count{padding-left:var(--sw-space-2);color:var(--sw-fg-muted);white-space:nowrap;flex-shrink:0;margin-left:auto;font-size:.875rem}.sw-dock{z-index:30;gap:var(--sw-space-2);padding:0 var(--sw-space-3) max(env(safe-area-inset-bottom),var(--sw-space-3));pointer-events:none;flex-direction:column;display:flex;position:fixed;bottom:0;left:0;right:0}.sw-dock__status,.sw-actionbar{pointer-events:auto;width:100%}.sw-actionbar{gap:var(--sw-space-2);padding:var(--sw-space-2);border:1px solid var(--sw-border);border-radius:var(--sw-radius-lg);background:var(--sw-surface);grid-template-columns:auto 1fr;display:grid}.sw-dock__status:empty{display:none}.sw-statuscard{gap:var(--sw-space-3);padding:var(--sw-space-3) var(--sw-space-3) var(--sw-space-3) var(--sw-space-4);border:1px solid var(--sw-border-strong);border-radius:var(--sw-radius-lg);background:var(--sw-surface);flex-direction:column;display:flex;box-shadow:0 8px 24px #00000040}.sw-statuscard[data-tone=ok]{border-color:var(--sw-on)}.sw-statuscard[data-tone=warning]{border-color:var(--sw-prod-border)}.sw-statuscard[data-tone=danger]{border-color:var(--sw-danger)}.sw-statuscard__head{align-items:flex-start;gap:var(--sw-space-3);display:flex}.sw-statuscard__icon{width:1.25rem;height:1.25rem;color:var(--sw-accent);border-radius:50%;flex-shrink:0;justify-content:center;align-items:center;margin-top:2px;display:flex}.sw-statuscard[data-tone=ok] .sw-statuscard__icon{background:var(--sw-on);color:var(--sw-surface)}.sw-statuscard[data-tone=warning] .sw-statuscard__icon{color:var(--sw-prod-fg)}.sw-statuscard[data-tone=danger] .sw-statuscard__icon{color:var(--sw-danger-fg)}.sw-statuscard__text{flex-direction:column;flex:1;min-width:0;padding-top:2px;display:flex}.sw-statuscard__title{font-size:.875rem;font-weight:600}.sw-statuscard__sub{color:var(--sw-fg-muted);font-size:.75rem}.sw-statuscard .sw-iconbtn{margin:-6px -6px 0 0}.sw-statuscard__links{gap:0 var(--sw-space-4);flex-wrap:wrap;display:flex}.sw-statuscard__links a{min-height:var(--sw-target);color:var(--sw-accent);text-underline-offset:4px;align-items:center;gap:4px;font-size:.875rem;font-weight:500;display:inline-flex}.sw-pulse{background:var(--sw-accent);border-radius:50%;width:.625rem;height:.625rem;animation:1.4s ease-in-out infinite sw-pulse}.sw-steps{gap:var(--sw-space-2);display:flex}.sw-step{flex-direction:column;flex:1;gap:6px;display:flex}.sw-step__bar{background:var(--sw-border-strong);border-radius:999px;height:4px;position:relative;overflow:hidden}.sw-step[data-state=done] .sw-step__bar{background:var(--sw-on)}.sw-step[data-state=failed] .sw-step__bar{background:var(--sw-danger)}.sw-step__run{background:var(--sw-accent);border-radius:999px;width:40%;animation:1.6s ease-in-out infinite sw-indeterminate;position:absolute;top:0;bottom:0;left:0}.sw-step__label{color:var(--sw-fg-muted);align-items:center;gap:4px;font-size:.75rem;display:flex}.sw-step[data-state=current] .sw-step__label{color:var(--sw-fg);font-weight:500}.sw-step[data-state=done] .sw-step__label{color:var(--sw-on-fg)}.sw-step[data-state=failed] .sw-step__label{color:var(--sw-danger-fg);font-weight:500}@keyframes sw-pulse{0%,to{opacity:1}50%{opacity:.35}}@keyframes sw-indeterminate{0%{transform:translate(-100%)}to{transform:translate(250%)}}.sw-project{gap:var(--sw-space-2);flex-direction:column;display:flex}.sw-project__head{align-items:baseline;gap:var(--sw-space-2);padding:0 var(--sw-space-1);display:flex}.sw-project__name{font:600 1.125rem var(--sw-mono)}.sw-table{border:1px solid var(--sw-border);border-radius:var(--sw-radius-lg);background:var(--sw-surface)}.sw-table__head{display:none}.sw-flag{gap:var(--sw-space-3);padding:var(--sw-space-3);grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"main menu""envs envs";display:grid}.sw-flag+.sw-flag{border-top:1px solid var(--sw-border)}.sw-flag__main{grid-area:main;min-width:0}.sw-flag__name{font:600 1rem/1.4 var(--sw-mono);overflow-wrap:anywhere}.sw-flag__desc{color:var(--sw-fg-muted);margin-top:2px;font-size:.875rem}.sw-flag__menu{margin:calc(var(--sw-space-2) * -1) calc(var(--sw-space-2) * -1) 0 0;grid-area:menu}.sw-envs{gap:var(--sw-space-2);flex-direction:column;grid-area:envs;display:flex}.sw-env{padding:6px var(--sw-space-3);border:1px solid var(--sw-border);border-radius:var(--sw-radius-md);background:var(--sw-surface);flex-direction:column;gap:6px;display:flex}.sw-env[data-serious]{border-color:var(--sw-prod-border);background:var(--sw-prod-subtle)}.sw-env__row{align-items:center;gap:var(--sw-space-1);flex-wrap:wrap;display:flex}.sw-env__name{font:500 .875rem var(--sw-mono);flex:1;align-items:center;gap:4px;display:flex}.sw-env[data-serious] .sw-env__name{color:var(--sw-prod-fg)}.sw-pct{align-items:center;gap:var(--sw-space-2);min-height:var(--sw-target);padding:0 var(--sw-space-2);border-radius:var(--sw-radius-md);color:var(--sw-fg);font:.875rem var(--sw-mono);font-variant-numeric:tabular-nums;cursor:pointer;background:0 0;border:0;display:inline-flex}.sw-pct[data-on=false]{color:var(--sw-fg-muted)}.sw-pct:hover:not(:disabled){background:var(--sw-surface-2)}.sw-pct:disabled{opacity:.6;cursor:not-allowed}.sw-pct__value{text-align:right;min-width:2.5rem}.sw-env__readonly{align-items:center;gap:var(--sw-space-2);min-height:var(--sw-target);font:.875rem var(--sw-mono);display:inline-flex}.sw-env__state{color:var(--sw-fg-muted);font-family:inherit}.sw-env__state[data-on=true]{color:var(--sw-on-fg)}.sw-meter{border-radius:999px;flex-shrink:0;width:2rem;height:4px;display:block;overflow:hidden}.sw-meter__track{fill:var(--sw-border-strong);fill-opacity:.5}.sw-meter__fill{fill:var(--sw-on)}.sw-env__meta{flex-wrap:wrap;gap:6px;padding-bottom:6px;display:flex}.sw-badge{border:1px solid var(--sw-border);border-radius:var(--sw-radius-sm);background:var(--sw-surface-2);color:var(--sw-fg-muted);white-space:nowrap;align-items:center;gap:4px;padding:2px 6px;font-size:.75rem;font-weight:500;display:inline-flex}.sw-badge[data-policy=pull_request],.sw-badge[data-finding]{border-color:var(--sw-prod-border);background:var(--sw-prod-subtle);color:var(--sw-prod-fg)}.sw-flag__badges{flex-wrap:wrap;gap:6px;margin-top:6px;display:flex}.sw-segments{padding:var(--sw-space-2) var(--sw-space-3);flex-direction:column;gap:6px;display:flex}.sw-segments__list{gap:6px var(--sw-space-3);flex-wrap:wrap;display:flex}.sw-segments__item{align-items:center;gap:6px;display:inline-flex}.sw-chip{border-radius:var(--sw-radius-sm);background:var(--sw-surface-2);color:var(--sw-fg-muted);font:.75rem var(--sw-mono);white-space:nowrap;padding:2px 6px}.sw-switch{align-items:center;gap:var(--sw-space-2);min-height:var(--sw-target);padding:0 var(--sw-space-1);border-radius:var(--sw-radius-md);color:var(--sw-fg);font:inherit;cursor:pointer;background:0 0;border:0;display:inline-flex}.sw-switch__track{border:1px solid var(--sw-border-strong);background:var(--sw-surface-2);border-radius:999px;flex-shrink:0;width:2.5rem;height:1.5rem;transition:background-color .15s;position:relative}.sw-switch__thumb{background:var(--sw-fg-muted);border-radius:50%;width:1.125rem;height:1.125rem;transition:transform .15s;position:absolute;top:2px;left:2px}.sw-switch[aria-checked=true] .sw-switch__track{border-color:var(--sw-on);background:var(--sw-on)}.sw-switch[aria-checked=true] .sw-switch__thumb{background:var(--sw-surface);transform:translate(1rem)}.sw-switch__text{min-width:2.25rem;color:var(--sw-fg-muted);text-align:left;font-size:.875rem;font-weight:500}.sw-switch[aria-checked=true] .sw-switch__text{color:var(--sw-on-fg)}.sw-switch:disabled{opacity:.6;cursor:not-allowed}.sw-menu{position:relative}.sw-menu__list{z-index:10;min-width:12rem;margin-top:var(--sw-space-1);padding:var(--sw-space-1);border:1px solid var(--sw-border-strong);border-radius:var(--sw-radius-md);background:var(--sw-surface);flex-direction:column;display:flex;position:absolute;top:100%;right:0;box-shadow:0 8px 24px #00000040}.sw-menu__item{align-items:center;gap:var(--sw-space-2);min-height:var(--sw-target);padding:0 var(--sw-space-3);border-radius:var(--sw-radius-sm);color:var(--sw-fg);font:inherit;text-align:left;cursor:pointer;background:0 0;border:0;font-size:.875rem;display:flex}.sw-menu__item:hover{background:var(--sw-surface-2)}.sw-menu__item[data-danger]{color:var(--sw-danger-fg)}.sw-menu__item[data-danger]:hover{background:var(--sw-danger-subtle)}.sw-empty-flags{align-items:flex-start;gap:var(--sw-space-3);padding:var(--sw-space-6) var(--sw-space-4);flex-direction:column;display:flex}.sw-card{border:1px solid var(--sw-border);border-radius:var(--sw-radius-lg);background:var(--sw-surface)}.sw-card__head{justify-content:space-between;align-items:center;gap:var(--sw-space-2);padding:var(--sw-space-3) var(--sw-space-4);border-bottom:1px solid var(--sw-border);display:flex}.sw-card__title{align-items:center;gap:var(--sw-space-2);font-size:.875rem;font-weight:600;display:flex}.sw-card__title svg{color:var(--sw-fg-muted)}.sw-card__count{color:var(--sw-fg-muted);font:.75rem var(--sw-mono)}.sw-card__empty{padding:var(--sw-space-6) var(--sw-space-4);color:var(--sw-fg-muted);font-size:.875rem}.sw-prs li+li{border-top:1px solid var(--sw-border)}.sw-pr{align-items:flex-start;gap:var(--sw-space-3);min-height:var(--sw-target);padding:var(--sw-space-3) var(--sw-space-4);color:inherit;text-decoration:none;display:flex}.sw-pr:hover{background:var(--sw-surface-2)}.sw-pr__avatar{border:1px solid var(--sw-border-strong);background:var(--sw-surface-2);width:1.25rem;height:1.25rem;color:var(--sw-fg-muted);font:500 .625rem var(--sw-mono);text-transform:uppercase;border-radius:50%;flex-shrink:0;justify-content:center;align-items:center;display:inline-flex}.sw-pr__text{flex-direction:column;flex:1;gap:2px;min-width:0;display:flex}.sw-pr__title{overflow-wrap:anywhere;font-size:.875rem}.sw-pr__meta{color:var(--sw-fg-muted);font-size:.75rem}.sw-pr__actions{align-items:center;gap:var(--sw-space-2);padding:0 var(--sw-space-4) var(--sw-space-3) calc(var(--sw-space-4) + 1.25rem + var(--sw-space-3));flex-wrap:wrap;display:flex}.sw-pr__conflict{border:1px solid var(--sw-danger);border-radius:var(--sw-radius-sm);background:var(--sw-danger-subtle);color:var(--sw-danger-fg);align-items:center;gap:4px;padding:2px 6px;font-size:.75rem;font-weight:500;display:inline-flex}.sw-pr__icon{color:var(--sw-fg-muted);flex-shrink:0;margin-top:4px}.sw-rev{gap:var(--sw-space-1);padding:var(--sw-space-2) var(--sw-space-4);flex-direction:column;font-size:.875rem;display:flex}.sw-rev__row{justify-content:space-between;align-items:center;gap:var(--sw-space-2);min-height:2rem;display:flex}.sw-rev__label{color:var(--sw-fg-muted)}.sw-rev__sha{color:var(--sw-fg);font-family:var(--sw-mono);align-items:center;gap:6px;display:inline-flex}.sw-rev__unknown{color:var(--sw-fg-muted);font-family:inherit}a.sw-rev__sha:hover{text-decoration:underline}.sw-dot{background:var(--sw-on);border-radius:50%;width:.5rem;height:.5rem}.sw-dot[data-synced=false]{background:var(--sw-prod-fg)}.sw-notice{align-items:flex-start;gap:var(--sw-space-3);padding:var(--sw-space-4);border:1px solid var(--sw-border);border-radius:var(--sw-radius-lg);background:var(--sw-surface-2);color:var(--sw-fg);display:flex}.sw-notice[data-tone=warning]{border-color:var(--sw-prod-border);background:var(--sw-prod-subtle)}.sw-notice[data-tone=danger]{border-color:var(--sw-danger);background:var(--sw-danger-subtle)}.sw-notice__icon{color:var(--sw-accent);flex-shrink:0;margin-top:2px;display:flex}.sw-notice[data-tone=warning] .sw-notice__icon{color:var(--sw-prod-fg)}.sw-notice[data-tone=danger] .sw-notice__icon{color:var(--sw-danger-fg)}.sw-notice__body{gap:var(--sw-space-1);flex-direction:column;flex:1;min-width:0;display:flex}.sw-notice__title{font-size:.875rem;font-weight:600}.sw-notice__text{color:var(--sw-fg-muted);overflow-wrap:anywhere;font-size:.875rem;line-height:1.6}.sw-notice__action{flex-shrink:0}.sw-problems{gap:var(--sw-space-1);margin-top:var(--sw-space-1);color:var(--sw-fg);font:.75rem var(--sw-mono);flex-direction:column;display:flex}.sw-callout{padding:var(--sw-space-3);border:1px solid var(--sw-prod-border);border-radius:var(--sw-radius-md);background:var(--sw-prod-subtle);font-size:.875rem}.sw-callout[data-tone=danger]{border-color:var(--sw-danger);background:var(--sw-danger-subtle)}.sw-state{align-items:center;gap:var(--sw-space-3);padding:3rem var(--sw-space-6);border:1px solid var(--sw-border);border-radius:var(--sw-radius-lg);background:var(--sw-surface);text-align:center;flex-direction:column;display:flex}.sw-state[data-dashed]{border:1px dashed var(--sw-border-strong);background:0 0}.sw-state__icon{color:var(--sw-fg-muted);display:flex}.sw-state__title{font-weight:600}.sw-state__text{max-width:24rem;color:var(--sw-fg-muted);font-size:.875rem}.sw-loading{gap:var(--sw-space-3);flex-direction:column;width:100%;max-width:72rem;display:flex}.sw-skeleton{border-radius:var(--sw-radius-md);background:var(--sw-surface-2);animation:1.4s ease-in-out infinite sw-pulse}.sw-skeleton--title{width:6rem;height:1.25rem}.sw-skeleton--row{height:5.5rem}.sw-signin{gap:var(--sw-space-4);width:100%;max-width:24rem;margin:var(--sw-space-6) auto;padding:var(--sw-space-6);border:1px solid var(--sw-border);border-radius:var(--sw-radius-lg);background:var(--sw-surface);flex-direction:column;display:flex}.sw-signin__title{font-size:1.375rem;font-weight:600}.sw-signin__button{width:100%}.sw-dialog{border:1px solid var(--sw-border);border-radius:var(--sw-radius-lg) var(--sw-radius-lg) 0 0;background:var(--sw-surface);width:100%;max-width:none;max-height:92dvh;color:var(--sw-fg);margin:auto 0 0;padding:0;overflow:hidden}.sw-dialog[open]{flex-direction:column;display:flex}.sw-dialog[data-danger]{border-color:var(--sw-danger)}.sw-dialog::backdrop{background:#0000008c}.sw-dialog__head{align-items:flex-start;gap:var(--sw-space-3);padding:var(--sw-space-4) var(--sw-space-3) var(--sw-space-4) 1.25rem;border-bottom:1px solid var(--sw-border);display:flex}.sw-dialog__icon{color:var(--sw-danger-fg);flex-shrink:0;margin-top:2px}.sw-dialog__heading{gap:var(--sw-space-1);flex-direction:column;flex:1;min-width:0;display:flex}.sw-dialog__title{overflow-wrap:anywhere;text-wrap:balance;font-size:1.125rem;font-weight:600}.sw-dialog__desc{color:var(--sw-fg-muted);font-size:.875rem}.sw-dialog__env{align-items:center;gap:var(--sw-space-2);flex-wrap:wrap;display:flex}.sw-dialog__body{padding:var(--sw-space-4) 1.25rem max(env(safe-area-inset-bottom),var(--sw-space-4));overflow-y:auto}.sw-form{gap:var(--sw-space-4);flex-direction:column;display:flex}.sw-summary{padding:.625rem var(--sw-space-3);border:1px solid var(--sw-border);border-radius:var(--sw-radius-md);background:var(--sw-surface-2);overflow-wrap:anywhere;font-size:.875rem}.sw-fieldset{border:0;min-width:0;margin:0;padding:0}.sw-fieldset legend{margin-bottom:6px;padding:0;font-size:.875rem;font-weight:500}.sw-seg{gap:var(--sw-space-1);padding:var(--sw-space-1);border:1px solid var(--sw-border-strong);border-radius:var(--sw-radius-md);grid-template-columns:1fr 1fr;display:grid}.sw-seg__item{justify-content:center;align-items:center;gap:var(--sw-space-2);min-height:var(--sw-target);border-radius:var(--sw-radius-sm);color:var(--sw-fg-muted);cursor:pointer;font-size:.875rem;font-weight:500;display:flex;position:relative}.sw-seg__item input{opacity:0;cursor:pointer;width:100%;height:100%;margin:0;position:absolute;inset:0}.sw-seg__item:focus-within{outline:2px solid var(--sw-focus);outline-offset:2px}.sw-seg__item[data-checked=true]{background:var(--sw-surface-2);color:var(--sw-fg)}.sw-seg__item[data-checked=true][data-on=true]{background:var(--sw-on-subtle);color:var(--sw-on-fg)}.sw-seg__dot{border:1px solid var(--sw-border-strong);border-radius:50%;width:.5rem;height:.5rem}.sw-seg__item[data-on=true] .sw-seg__dot{border-color:var(--sw-on);background:var(--sw-on)}.sw-field{flex-direction:column;gap:6px;display:flex}.sw-field__label{font-size:.875rem;font-weight:500}.sw-field__control{align-items:center;display:flex;position:relative}.sw-field__suffix{color:var(--sw-fg-muted);font:.875rem var(--sw-mono);pointer-events:none;position:absolute;right:12px}.sw-field__error,.sw-field__hint{font-size:.875rem;line-height:1.5}.sw-field__error{color:var(--sw-danger-fg);align-items:flex-start;gap:6px;display:flex}.sw-field__error svg{flex-shrink:0;margin-top:2px}.sw-field__hint{color:var(--sw-fg-muted)}.sw-routes{gap:var(--sw-space-2);flex-direction:column;display:flex}.sw-route{align-items:flex-start;gap:var(--sw-space-3);min-height:var(--sw-target);padding:var(--sw-space-3);border:1px solid var(--sw-border-strong);border-radius:var(--sw-radius-md);cursor:pointer;display:flex}.sw-route[data-checked=true]{border-color:var(--sw-accent);background:var(--sw-accent-subtle)}.sw-route[data-danger][data-checked=true]{border-color:var(--sw-danger);background:var(--sw-danger-subtle)}.sw-route input{width:1rem;height:1rem;accent-color:var(--sw-accent);flex-shrink:0;margin:3px 0 0}.sw-route[data-danger] input{accent-color:var(--sw-danger)}.sw-route__text{flex-direction:column;gap:2px;display:flex}.sw-route__title{align-items:center;gap:6px;font-size:.875rem;font-weight:500;display:flex}.sw-route[data-danger] .sw-route__title{color:var(--sw-danger-fg)}.sw-route__detail{color:var(--sw-fg-muted);font-size:.875rem;line-height:1.5}.sw-initial{flex-direction:column;display:flex}.sw-row{justify-content:space-between;align-items:center;gap:var(--sw-space-3);padding:2px 0;display:flex}.sw-row+.sw-row{border-top:1px solid var(--sw-border)}.sw-blocked{padding:var(--sw-space-3);border:1px solid var(--sw-danger);border-radius:var(--sw-radius-md);background:var(--sw-danger-subtle);font-size:.875rem}.sw-actions{gap:var(--sw-space-2);flex-direction:column-reverse;display:flex}@media (min-width:40rem){.sw-header__inner{padding:0 var(--sw-space-6)}.sw-header__sep{color:var(--sw-border-strong);display:inline}.sw-header__repo{display:inline-flex}.sw-main{padding:var(--sw-space-4) var(--sw-space-6) 5rem}.sw-toolbar__actions{display:flex}.sw-toolbar__filters{flex-wrap:wrap;margin:0;padding:0;overflow:visible}.sw-actionbar{display:none}.sw-dock{padding:0 var(--sw-space-6) var(--sw-space-6);align-items:flex-end}.sw-dock__status{max-width:28rem}.sw-empty-flags{flex-direction:row;justify-content:space-between;align-items:center}.sw-dialog{border-radius:var(--sw-radius-lg);max-width:32rem;max-height:calc(100dvh - 3rem);margin:auto}.sw-actions{flex-direction:row;justify-content:flex-end}}@media (min-width:48rem){.sw-readonly-badge{display:inline}.sw-login{clip-path:none;width:auto;height:auto;position:static;overflow:visible}}@media (min-width:64rem){.sw-main{padding-top:var(--sw-space-6);grid-template-columns:minmax(0,1fr) 18rem}.sw-aside{align-self:start;position:sticky;top:5rem}.sw-table__head{gap:var(--sw-space-3);padding:var(--sw-space-2) var(--sw-space-4);border-bottom:1px solid var(--sw-border);color:var(--sw-fg-muted);font-size:.75rem;font-weight:500;display:flex}.sw-col-flag,.sw-flag__main{flex:0 0 clamp(11rem,26%,18rem)}.sw-col-env{min-width:0;font-family:var(--sw-mono);flex:1 1 0;align-items:center;gap:4px;display:flex}.sw-col-env[data-serious]{color:var(--sw-prod-fg)}.sw-col-menu,.sw-flag__menu{flex:0 0 var(--sw-target)}.sw-flag{padding:var(--sw-space-3) var(--sw-space-4);align-items:flex-start;display:flex}.sw-flag__main{padding-top:6px}.sw-flag__menu{align-self:center;margin:0}.sw-envs{display:contents}.sw-env{flex:1 1 0;align-self:stretch;min-width:0}.sw-env__name{clip-path:inset(50%);white-space:nowrap;width:1px;height:1px;position:absolute;overflow:hidden}.sw-pct{margin:0 auto 0 calc(var(--sw-space-2) * -1)}}@media (prefers-reduced-motion:reduce){.sw-app *,.sw-app :before,.sw-app :after{transition-duration:.01ms!important;animation-duration:.01ms!important;animation-iteration-count:1!important}}.sw-variant-row{align-items:end;gap:var(--sw-space-2);grid-template-columns:1fr 1fr auto;display:grid}.sw-pct[data-variant=true] .sw-pct__value{font-family:var(--sw-mono);font-size:.8125rem}.sw-badge[data-type]{font-family:var(--sw-mono)}\n/*$vite$:1*/' }
};

// src/server/panel/assets.ts
var PANEL_CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://avatars.githubusercontent.com data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
function panelHeaders(cacheControl) {
  return new Headers({
    "Cache-Control": cacheControl,
    "Content-Security-Policy": PANEL_CSP,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer"
  });
}
function assetCacheControl(path) {
  return path.startsWith(PANEL_ASSETS_PREFIX) ? "public, max-age=31536000, immutable" : "no-store";
}

// src/flags/errors.ts
var CompileError = class extends Error {
  problems;
  constructor(problems) {
    super(problems.join("\n"));
    this.name = "CompileError";
    this.problems = problems;
  }
};

// src/flags/edit.ts
var import_yaml = __toESM(require_dist(), 1);

// src/flags/segments.ts
function isReference(item) {
  return item.startsWith("@");
}
function expandList(label, items, segments) {
  const keys = [];
  const seen = /* @__PURE__ */ new Set();
  const referenced = /* @__PURE__ */ new Set();
  const direct = /* @__PURE__ */ new Set();
  const via = /* @__PURE__ */ new Map();
  const problems = [];
  const add = (key, from) => {
    if (from === void 0) direct.add(key);
    else via.set(key, [...via.get(key) ?? [], from]);
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  };
  for (const item of items ?? []) {
    if (!isReference(item)) {
      add(item, void 0);
      continue;
    }
    if (!SEGMENT_REF_RE.test(item)) {
      problems.push(`${label} has "${item}", which is not a segment reference (@ followed by a segment name)`);
      continue;
    }
    const name = item.slice(1);
    const segment = segments !== void 0 && Object.hasOwn(segments, name) ? segments[name] : void 0;
    if (!segment) {
      problems.push(`${label} references unknown segment "${item}"`);
      continue;
    }
    referenced.add(name);
    for (const key of segment.keys) add(key, name);
  }
  for (const key of direct) via.delete(key);
  if (keys.length > MAX_LIST_KEYS) {
    problems.push(`${label} holds more than ${MAX_LIST_KEYS} keys after expanding segments`);
  }
  return { keys, segments: [...referenced].sort(), via, problems };
}
function expandState(state, segments) {
  const allow = expandList("allow", state.allow, segments);
  const deny = expandList("deny", state.deny, segments);
  const problems = [...allow.problems, ...deny.problems];
  if (problems.length === 0) {
    const denied = new Set(deny.keys);
    const clash = allow.keys.find((k) => denied.has(k));
    if (clash !== void 0) {
      const names = [.../* @__PURE__ */ new Set([...allow.via.get(clash) ?? [], ...deny.via.get(clash) ?? []])].sort();
      const where = names.length === 0 ? "" : ` (through segment${names.length === 1 ? "" : "s"} ${names.map((n) => `"${n}"`).join(", ")})`;
      problems.push(`a key is in both allow and deny${where}`);
    }
  }
  return {
    allow: allow.keys,
    deny: deny.keys,
    allowSegments: allow.segments,
    denySegments: deny.segments,
    problems
  };
}

// src/flags/multivariate.ts
function flagTypeOf(body) {
  return typeof body["type"] === "string" ? body["type"] : "boolean";
}
function isMultivariateFlag(body) {
  return MULTIVARIATE_TYPES.includes(flagTypeOf(body));
}
function expandTargets(state, segments) {
  const targets = state["targets"];
  if (!isRecord(targets)) return { state, problems: [], segments: [] };
  const expanded = {};
  const problems = [];
  const referenced = /* @__PURE__ */ new Set();
  for (const [name, items] of Object.entries(targets)) {
    if (!Array.isArray(items)) continue;
    const list = expandList(`targets.${name}`, items, segments);
    problems.push(...list.problems);
    expanded[name] = list.keys;
    for (const s of list.segments) referenced.add(s);
  }
  return { state: { ...state, targets: expanded }, problems, segments: [...referenced].sort() };
}
function multivariateFlagProblems(name, body, environments, segments) {
  const problems = [];
  const type = flagTypeOf(body);
  const variants = body["variants"];
  for (const p of definitionProblems(type, variants, body["off"])) problems.push(`/flags/${name}: ${p}`);
  const names = isRecord(variants) ? Object.keys(variants) : [];
  for (const env of environments) {
    const state = body[env];
    if (!isRecord(state)) continue;
    const expanded = expandTargets(state, segments);
    for (const p of expanded.problems) problems.push(`/flags/${name}/${env}: ${p}`);
    if (expanded.problems.length === 0) {
      for (const p of stateRuleProblems(expanded.state, names)) problems.push(`/flags/${name}/${env}: ${p}`);
    }
  }
  return problems;
}
function booleanFlagProblems(name, body, environments) {
  const problems = [];
  for (const field of ["variants", "off"]) {
    if (body[field] !== void 0) problems.push(`/flags/${name}: "${field}" is allowed only on string, number and json flags (set type)`);
  }
  for (const env of environments) {
    const state = body[env];
    if (!isRecord(state)) continue;
    for (const field of ["serve", "split", "targets"]) {
      if (state[field] !== void 0) problems.push(`/flags/${name}/${env}: "${field}" is allowed only on string, number and json flags (set type)`);
    }
  }
  return problems;
}
function variantBytes(flags) {
  let total = 0;
  for (const body of Object.values(flags)) {
    if (!isMultivariateFlag(body) || !isRecord(body["variants"])) continue;
    for (const value of Object.values(body["variants"])) total += jsonBytes(value);
  }
  return total;
}
function projectSizeProblems(flags) {
  const total = variantBytes(flags);
  return total > MAX_VARIANT_BYTES_PER_PROJECT ? [`/flags: variant values total ${total} bytes, over the ${MAX_VARIANT_BYTES_PER_PROJECT} byte limit of a project file`] : [];
}

// src/flags/edit.ts
function applyEdits(text, edits) {
  let next = text;
  for (const e of [...edits].sort((x, y) => y.at - x.at)) next = next.slice(0, e.at) + e.text + next.slice(e.end);
  return next;
}
function eolOf(text) {
  return text.includes("\r\n") ? "\r\n" : "\n";
}
function lineStartOf(text, pos) {
  return text.lastIndexOf("\n", pos - 1) + 1;
}
function lineEndOf(text, pos) {
  const i = text.indexOf("\n", pos);
  if (i === -1) return text.length;
  return text[i - 1] === "\r" ? i - 1 : i;
}
function nodeEndOf(text, rangeEnd) {
  const at = rangeEnd > 0 && text[rangeEnd - 1] === "\n" ? rangeEnd - 1 : rangeEnd;
  return lineEndOf(text, at);
}
function validated(check, name, text) {
  const result = check({ name, text });
  if (!result.data) throw new CompileError(result.problems);
  return result.data;
}
function load(check, name, text, project) {
  const data = validated(check, name, text);
  if (data.project !== project) {
    throw new CompileError([`${name}: project is "${data.project}", not "${project}"`]);
  }
  return data;
}
function nameText(name) {
  return /^(true|false|null)$/.test(name) ? JSON.stringify(name) : name;
}
function multivariateStateText(state) {
  if (state.serve !== void 0 && state.split !== void 0) {
    throw new CompileError(["a state cannot have both serve and split"]);
  }
  const parts = [`enabled: ${state.enabled}`];
  if (state.serve !== void 0) parts.push(`serve: ${nameText(state.serve)}`);
  if (state.split !== void 0) {
    parts.push(`split: { ${Object.entries(state.split).map(([name, weight]) => `${nameText(name)}: ${weight}`).join(", ")} }`);
  }
  const targets = Object.entries(state.targets ?? {}).filter(([, keys]) => keys.length > 0);
  if (targets.length > 0) {
    parts.push(`targets: { ${targets.map(([name, keys]) => `${nameText(name)}: [${keys.map((k) => JSON.stringify(k)).join(", ")}]`).join(", ")} }`);
  }
  return `{ ${parts.join(", ")} }`;
}
function setFlagWith(check, text, opts) {
  const variantEdit = opts.serve !== void 0 || opts.split !== void 0 || opts.targets !== void 0;
  if (opts.enabled === void 0 && opts.rollout === void 0 && !variantEdit) {
    throw new CompileError(["nothing to set: pass --enabled, --rollout, --serve, --split or --targets"]);
  }
  if (opts.serve !== void 0 && opts.split !== void 0) {
    throw new CompileError(["pass either --serve or --split, not both"]);
  }
  if (opts.rollout !== void 0 && !(Number.isInteger(opts.rollout) && opts.rollout >= 0 && opts.rollout <= 100)) {
    throw new CompileError(["--rollout must be an integer from 0 to 100"]);
  }
  const before = load(check, opts.name, text, opts.project);
  if (!before.environments.includes(opts.env)) {
    throw new CompileError([`${opts.name}: unknown environment "${opts.env}"`]);
  }
  if (!Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: unknown flag "${opts.flag}"`]);
  }
  const body = before.flags[opts.flag] ?? {};
  const multivariate = isMultivariateFlag(body);
  if (multivariate && opts.rollout !== void 0) {
    throw new CompileError([`${opts.name}: ${opts.flag} is a multivariate flag and has no rollout; use serve, split or targets`]);
  }
  if (!multivariate && variantEdit) {
    throw new CompileError([`${opts.name}: ${opts.flag} is a boolean flag; serve, split and targets apply to multivariate flags`]);
  }
  const doc = (0, import_yaml.parseDocument)(text, { uniqueKeys: true });
  const state = doc.getIn(["flags", opts.flag, opts.env], true);
  if (!(0, import_yaml.isMap)(state)) throw new CompileError([`${opts.name}: ${opts.flag}.${opts.env} is not a mapping`]);
  if (variantEdit) {
    const range = state.range;
    if (!range) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.${opts.env}`]);
    const was = body[opts.env] ?? {};
    const rule = opts.serve !== void 0 ? { serve: opts.serve } : opts.split !== void 0 ? { split: opts.split } : { serve: was.serve, split: was.split };
    const targets = opts.targets !== void 0 ? opts.targets : was.targets;
    const written = multivariateStateText({ enabled: opts.enabled ?? was.enabled, ...rule, targets });
    const next2 = applyEdits(text, [{ at: range[0], end: state.flow ? range[1] : nodeEndOf(text, range[1]), text: written }]);
    validated(check, opts.name, next2);
    return next2;
  }
  const edits = [];
  const eol = eolOf(text);
  const firstItem = state.items[0];
  const apply = (key, value) => {
    const pair = state.items.find((i) => (0, import_yaml.isScalar)(i.key) && i.key.value === key);
    const node = pair?.value;
    if (pair && (0, import_yaml.isScalar)(node) && node.range) {
      edits.push({ at: node.range[0], end: node.range[1], text: value });
      return;
    }
    const keyRange = firstItem && (0, import_yaml.isScalar)(firstItem.key) ? firstItem.key.range : void 0;
    if (!keyRange) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.${opts.env}`]);
    if (state.flow) {
      edits.push({ at: keyRange[0], end: keyRange[0], text: `${key}: ${value}, ` });
    } else {
      const indent = text.slice(lineStartOf(text, keyRange[0]), keyRange[0]);
      edits.push({ at: keyRange[0], end: keyRange[0], text: `${key}: ${value}${eol}${indent}` });
    }
  };
  if (opts.enabled !== void 0) apply("enabled", String(opts.enabled));
  if (opts.rollout !== void 0) apply("rollout", String(opts.rollout));
  const next = applyEdits(text, edits);
  validated(check, opts.name, next);
  return next;
}
function flagsMapOf(doc, name) {
  const flags = doc.get("flags", true);
  if (!(0, import_yaml.isMap)(flags) || !flags.range) throw new CompileError([`${name}: flags is not a mapping`]);
  return flags;
}
function checkFlagName(flag) {
  if (!FLAG_RE.test(flag)) throw new CompileError([`invalid flag name "${flag}"`]);
}
function checkDescription(description) {
  if (description.length < 1 || description.length > MAX_DESCRIPTION_LENGTH) {
    throw new CompileError([`description must be 1 to ${MAX_DESCRIPTION_LENGTH} characters`]);
  }
}
function stateText(state) {
  if (state.serve !== void 0 || state.split !== void 0 || state.targets !== void 0) {
    if (state.rollout !== void 0) throw new CompileError(["a multivariate state cannot have rollout"]);
    return multivariateStateText({ enabled: state.enabled, serve: state.serve, split: state.split, targets: state.targets });
  }
  const rollout = state.rollout;
  if (rollout !== void 0 && !(Number.isInteger(rollout) && rollout >= 0 && rollout <= 100)) {
    throw new CompileError(["rollout must be an integer from 0 to 100"]);
  }
  return rollout === void 0 || rollout === 100 ? `{ enabled: ${state.enabled} }` : `{ enabled: ${state.enabled}, rollout: ${rollout} }`;
}
function createFlagWith(check, text, opts) {
  checkFlagName(opts.flag);
  checkDescription(opts.description);
  const before = load(check, opts.name, text, opts.project);
  if (Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: flag "${opts.flag}" already exists`]);
  }
  if (Object.keys(before.flags).length >= MAX_FLAGS_PER_PROJECT) {
    throw new CompileError([`${opts.name}: a project holds at most ${MAX_FLAGS_PER_PROJECT} flags`]);
  }
  for (const env of Object.keys(opts.states ?? {})) {
    if (!before.environments.includes(env)) throw new CompileError([`${opts.name}: unknown environment "${env}"`]);
  }
  const eol = eolOf(text);
  const doc = (0, import_yaml.parseDocument)(text, { uniqueKeys: true });
  const flags = flagsMapOf(doc, opts.name);
  const first = flags.items[0];
  const firstKey = first && (0, import_yaml.isScalar)(first.key) ? first.key.range : void 0;
  const indent = firstKey ? text.slice(lineStartOf(text, firstKey[0]), firstKey[0]) : "  ";
  const lines = [
    `${indent}${opts.flag}:`,
    `${indent}  description: ${JSON.stringify(opts.description)}`,
    ...opts.lifetime === void 0 ? [] : [`${indent}  lifetime: ${opts.lifetime}`],
    ...opts.expires === void 0 ? [] : [`${indent}  expires: ${opts.expires}`],
    ...opts.type === void 0 ? [] : [
      `${indent}  type: ${opts.type}`,
      `${indent}  variants:`,
      ...Object.entries(opts.variants ?? {}).map(
        ([name, value]) => `${indent}    ${nameText(name)}: ${typeof value === "string" ? JSON.stringify(value) : String(value)}`
      ),
      ...opts.off === void 0 ? [] : [`${indent}  off: ${nameText(opts.off)}`]
    ],
    ...before.environments.map((env) => {
      const given = opts.states?.[env];
      const initial = given ?? (opts.type !== void 0 && opts.off !== void 0 ? { enabled: false, serve: opts.off } : { enabled: false });
      return `${indent}  ${env}: ${stateText(initial)}`;
    })
  ];
  const block = lines.join(eol);
  let next;
  if (flags.items.length === 0) {
    let at = flags.range?.[0] ?? 0;
    while (at > 0 && (text[at - 1] === " " || text[at - 1] === "	")) at--;
    next = applyEdits(text, [{ at, end: flags.range?.[1] ?? at, text: eol + block }]);
  } else if (flags.flow) {
    throw new CompileError([`${opts.name}: flags written in flow style cannot be edited; use block style`]);
  } else {
    const at = nodeEndOf(text, flags.range?.[1] ?? text.length);
    next = applyEdits(text, [{ at, end: at, text: eol + block }]);
  }
  validated(check, opts.name, next);
  return next;
}
function describeFlagWith(check, text, opts) {
  checkDescription(opts.description);
  const before = load(check, opts.name, text, opts.project);
  if (!Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: unknown flag "${opts.flag}"`]);
  }
  const doc = (0, import_yaml.parseDocument)(text, { uniqueKeys: true });
  const node = doc.getIn(["flags", opts.flag, "description"], true);
  if (!(0, import_yaml.isScalar)(node) || !node.range) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.description`]);
  const next = applyEdits(text, [{ at: node.range[0], end: node.range[1], text: JSON.stringify(opts.description) }]);
  const after = validated(check, opts.name, next);
  if (after.flags[opts.flag]?.["description"] !== opts.description) {
    throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.description`]);
  }
  return next;
}
function setLifecycleWith(check, text, opts) {
  const before = load(check, opts.name, text, opts.project);
  if (!Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: unknown flag "${opts.flag}"`]);
  }
  const doc = (0, import_yaml.parseDocument)(text, { uniqueKeys: true });
  const body = doc.getIn(["flags", opts.flag], true);
  if (!(0, import_yaml.isMap)(body) || body.flow) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
  const pairOf = (key) => body.items.find((i) => (0, import_yaml.isScalar)(i.key) && i.key.value === key);
  const description = pairOf("description");
  const descriptionKey = description && (0, import_yaml.isScalar)(description.key) ? description.key.range : void 0;
  const descriptionValue = description && (0, import_yaml.isScalar)(description.value) ? description.value.range : void 0;
  if (!descriptionKey || !descriptionValue) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
  const indent = text.slice(lineStartOf(text, descriptionKey[0]), descriptionKey[0]);
  const eol = eolOf(text);
  const edits = [];
  const inserts = /* @__PURE__ */ new Map();
  const insertAfter = (at, line) => void inserts.set(at, [...inserts.get(at) ?? [], line]);
  const afterDescription = nodeEndOf(text, descriptionValue[1]);
  const wanted = [
    ["lifetime", opts.lifetime],
    ["expires", opts.expires]
  ];
  for (const [key, value] of wanted) {
    if (value === void 0) continue;
    const pair = pairOf(key);
    const keyRange = pair && (0, import_yaml.isScalar)(pair.key) ? pair.key.range : void 0;
    const valueRange = pair && (0, import_yaml.isScalar)(pair.value) ? pair.value.range : void 0;
    if (pair && keyRange && valueRange) {
      if (value === null) {
        let end = lineEndOf(text, valueRange[1] > 0 ? valueRange[1] - 1 : 0);
        if (text[end] === "\r") end++;
        if (text[end] === "\n") end++;
        edits.push({ at: lineStartOf(text, keyRange[0]), end, text: "" });
      } else {
        edits.push({ at: valueRange[0], end: valueRange[1], text: value });
      }
    } else if (value !== null) {
      const lifetimePair = key === "expires" ? pairOf("lifetime") : void 0;
      const lifetimeValue = lifetimePair && (0, import_yaml.isScalar)(lifetimePair.value) ? lifetimePair.value.range : void 0;
      insertAfter(lifetimeValue ? lineEndOf(text, lifetimeValue[1] > 0 ? lifetimeValue[1] - 1 : 0) : afterDescription, `${indent}${key}: ${value}`);
    }
  }
  for (const [at, lines] of inserts) edits.push({ at, end: at, text: lines.map((l) => eol + l).join("") });
  const next = applyEdits(text, edits);
  const after = validated(check, opts.name, next);
  const flag = after.flags[opts.flag] ?? {};
  for (const [key, value] of wanted) {
    if (value === void 0) continue;
    if ((value === null ? void 0 : value) !== flag[key]) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.${key}`]);
  }
  return next;
}
function deleteFlagWith(check, text, opts) {
  const before = load(check, opts.name, text, opts.project);
  if (!Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: unknown flag "${opts.flag}"`]);
  }
  const doc = (0, import_yaml.parseDocument)(text, { uniqueKeys: true });
  const flags = flagsMapOf(doc, opts.name);
  const index = flags.items.findIndex((i) => (0, import_yaml.isScalar)(i.key) && i.key.value === opts.flag);
  const pair = flags.items[index];
  const keyRange = pair && (0, import_yaml.isScalar)(pair.key) ? pair.key.range : void 0;
  const valueRange = pair && (0, import_yaml.isMap)(pair.value) ? pair.value.range : void 0;
  if (!pair || !keyRange || !valueRange) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
  const commentOnly = (from) => /^[ \t]*#/.test(text.slice(from, lineEndOf(text, from)));
  let next;
  if (flags.items.length === 1) {
    const valueNode = pair.value;
    if (!(0, import_yaml.isMap)(valueNode)) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
    const parent = flags.range;
    if (!parent) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
    let at = parent[0];
    while (at > 0 && (text[at - 1] === " " || text[at - 1] === "	" || text[at - 1] === "\n" || text[at - 1] === "\r")) at--;
    next = applyEdits(text, [{ at, end: nodeEndOf(text, valueRange[1]), text: " {}" }]);
  } else {
    let start = lineStartOf(text, keyRange[0]);
    while (start > 0 && commentOnly(lineStartOf(text, start - 1))) start = lineStartOf(text, start - 1);
    const nextPair = flags.items[index + 1];
    const nextKey = nextPair && (0, import_yaml.isScalar)(nextPair.key) ? nextPair.key.range : void 0;
    let end;
    if (nextKey) {
      end = lineStartOf(text, nextKey[0]);
      while (end > start && commentOnly(lineStartOf(text, end - 1))) end = lineStartOf(text, end - 1);
    } else {
      end = nodeEndOf(text, valueRange[1]);
      if (text[end] === "\r") end++;
      if (text[end] === "\n") end++;
    }
    next = applyEdits(text, [{ at: start, end, text: "" }]);
  }
  validated(check, opts.name, next);
  return next;
}
function renderProjectFile(check, project, environments) {
  if (!PROJECT_RE.test(project)) throw new CompileError([`invalid project name "${project}"`]);
  const text = `project: ${project}
environments: [${environments.join(", ")}]
flags: {}
`;
  validated(check, `${project}.yaml`, text);
  return text;
}

// src/flags/parse.ts
var import_yaml2 = __toESM(require_dist(), 1);

// src/flags/lifecycle.ts
function isRealDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}
function todayUtc(now) {
  return now.toISOString().slice(0, 10);
}
function flagFindings(file, flag, today) {
  const body = file.flags[flag];
  if (!body) return [];
  const lifetime = body["lifetime"];
  if (lifetime === "permanent") return [];
  const findings = [];
  const expires = body["expires"];
  if (lifetime === "temporary" && typeof expires === "string" && expires < today) findings.push("expired");
  const states = file.environments.map((env) => body[env]);
  const allOn = isMultivariateFlag(body) ? states.every((s) => s.enabled && s.serve !== void 0 && s.serve === states[0]?.serve && !s.split && !Object.keys(s.targets ?? {}).length) : states.every((s) => s.enabled && (s.rollout ?? 100) === 100 && !s.allow?.length && !s.deny?.length);
  if (allOn) findings.push("ready_to_remove");
  return findings;
}
function unusedSegments(file) {
  const used = /* @__PURE__ */ new Set();
  for (const body of Object.values(file.flags)) {
    for (const env of file.environments) {
      const s = body[env];
      const items = [...s.allow ?? [], ...s.deny ?? [], ...Object.values(s.targets ?? {}).flat()];
      for (const item of items) if (item.startsWith("@")) used.add(item.slice(1));
    }
  }
  return Object.keys(file.segments ?? {}).filter((name) => !used.has(name)).sort();
}

// src/flags/parse.ts
function parseYamlText(text) {
  const doc = (0, import_yaml2.parseDocument)(text, { uniqueKeys: true });
  if (doc.errors.length > 0) {
    return {
      problems: doc.errors.map((e) => {
        const message = e.message.replace(/\s+/g, " ");
        const hint = message.includes("reserved character @") ? ' (a segment reference must be quoted: "@name")' : "";
        return `YAML: ${message}${hint}`;
      })
    };
  }
  let anchored = false;
  (0, import_yaml2.visit)(doc, {
    Alias: () => void (anchored = true),
    Node: (_key, node) => void (node.anchor && (anchored = true))
  });
  if (anchored) return { problems: ["YAML: anchors and aliases are not allowed"] };
  return { value: doc.toJS(), problems: [] };
}
function schemaProblems(errors) {
  const problems = (errors ?? []).map((e) => {
    const extra = e.keyword === "additionalProperties" ? ` (${String(e.params["additionalProperty"])})` : "";
    return `${e.instancePath || "/"}: ${e.message ?? "invalid"}${extra}`;
  });
  return problems.length > 0 ? problems : ["/: invalid"];
}
function reservedEnvironmentProblems(names, path) {
  if (!Array.isArray(names) && (typeof names !== "object" || names === null)) return [];
  const list = Array.isArray(names) ? names : Object.keys(names);
  return list.filter((n) => typeof n === "string" && RESERVED_ENVIRONMENTS.includes(n)).map((n) => `${path}: environment name "${n}" is reserved (flag-level keys: ${RESERVED_ENVIRONMENTS.join(", ")}); rename the environment`);
}
function parseFlagsTextWith(validate2, text) {
  const parsed2 = parseYamlText(text);
  if (parsed2.problems.length > 0) return { problems: parsed2.problems };
  const data = parsed2.value;
  if (!validate2(data)) {
    const reserved = reservedEnvironmentProblems(data?.environments, "/environments");
    const rest = (validate2.errors ?? []).filter((e) => !(reserved.length > 0 && e.keyword === "not" && e.instancePath.startsWith("/environments/")));
    return { problems: [...reserved, ...rest.length > 0 ? schemaProblems(rest) : []] };
  }
  const file = data;
  const problems = [];
  const expected = [...file.environments].sort();
  for (const [name, segment] of Object.entries(file.segments ?? {})) {
    for (const key of segment.keys) {
      if (isReference(key)) problems.push(`/segments/${name}: a segment cannot reference another segment ("${key}")`);
    }
  }
  for (const [name, flag] of Object.entries(file.flags)) {
    const defined = Object.keys(flag).filter((k) => !FLAG_FIELDS.includes(k)).sort();
    if (flag["expires"] !== void 0) {
      if (flag["lifetime"] !== "temporary") problems.push(`/flags/${name}: expires is allowed only with lifetime: temporary`);
      else if (!isRealDate(String(flag["expires"]))) problems.push(`/flags/${name}/expires: "${String(flag["expires"])}" is not a real date (YYYY-MM-DD)`);
    }
    for (const env of expected) {
      if (!defined.includes(env)) problems.push(`/flags/${name}: missing environment "${env}"`);
    }
    const multivariate = isMultivariateFlag(flag);
    const hasNested = Object.values(file.segments ?? {}).some((s) => s.keys.some(isReference));
    for (const env of defined) {
      if (!expected.includes(env)) {
        problems.push(`/flags/${name}: environment "${env}" is not listed in environments`);
      }
      if (multivariate) continue;
      const state = flag[env];
      if (!hasNested) {
        for (const problem of expandState(state, file.segments).problems) problems.push(`/flags/${name}/${env}: ${problem}`);
      }
    }
    if (multivariate) {
      problems.push(...multivariateFlagProblems(name, flag, hasNested ? [] : expected.filter((e) => defined.includes(e)), file.segments));
    } else {
      if (flagTypeOf(flag) !== "boolean") problems.push(`/flags/${name}: unknown type "${flagTypeOf(flag)}"`);
      problems.push(...booleanFlagProblems(name, flag, expected.filter((e) => defined.includes(e))));
    }
  }
  problems.push(...projectSizeProblems(file.flags));
  return problems.length > 0 ? { problems } : { data: file, problems };
}
var FLAG_FIELDS = ["description", "lifetime", "expires", "type", "variants", "off"];
function checkFileWith(parse, file) {
  const result = parse(file.text);
  const problems = result.problems.map((p) => `${file.name}: ${p}`);
  if (result.data) {
    const expected = file.name.replace(/\.yaml$/, "");
    if (result.data.project !== expected) {
      problems.push(
        `${file.name}: project "${result.data.project}" must equal the file name "${expected}"`
      );
    }
  }
  return problems.length > 0 ? { problems } : { data: result.data, problems };
}

// src/flags/replay.ts
var ReplayConflict = class extends Error {
  constructor(flag, environment, reason) {
    super(reason);
    this.flag = flag;
    this.environment = environment;
    this.reason = reason;
    this.name = "ReplayConflict";
  }
  flag;
  environment;
  reason;
};
var sortedEntries = (map) => Object.entries(map ?? {}).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
function norm(state) {
  const s = state;
  const rule = {};
  if (s.serve !== void 0) rule.serve = s.serve;
  if (s.split !== void 0) rule.split = sortedEntries(s.split);
  return { enabled: s.enabled, rollout: s.rollout ?? 100, allow: s.allow ?? [], deny: s.deny ?? [], rule, targets: sortedEntries(s.targets) };
}
var same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function typed(file, flag) {
  const body = file.flags[flag];
  if (body?.["type"] === void 0) return null;
  return { type: body["type"], variants: sortedEntries(body["variants"]), off: body["off"] };
}
function describeOf(file, flag) {
  return String(file.flags[flag]?.["description"]);
}
function lifecycleOf(file, flag) {
  const body = file.flags[flag];
  return {
    lifetime: body?.["lifetime"] ?? null,
    expires: body?.["expires"] ?? null
  };
}
function stateOf(file, flag, env) {
  return norm(file.flags[flag]?.[env]);
}
function definition(file, flag) {
  return {
    description: describeOf(file, flag),
    lifecycle: lifecycleOf(file, flag),
    typed: typed(file, flag),
    states: file.environments.map((env) => [env, stateOf(file, flag, env)])
  };
}
var lists = (s) => s.allow.length > 0 || s.deny.length > 0;
function unsupported(what) {
  return new CompileError([`${what}; resolve this pull request by hand on GitHub`]);
}
function diffOps(base, head) {
  if (base.project !== head.project || !same(base.environments, head.environments)) {
    throw unsupported("The pull request changes the project or its environments");
  }
  if (!same(base.segments ?? {}, head.segments ?? {})) throw unsupported("The pull request edits segments");
  const ops = [];
  for (const flag of Object.keys(head.flags)) {
    if (!Object.hasOwn(base.flags, flag)) {
      if (head.environments.some((env) => lists(stateOf(head, flag, env)))) {
        throw unsupported(`The new flag "${flag}" has allow or deny keys`);
      }
      if (head.flags[flag]?.["type"] === "json") throw unsupported(`The new flag "${flag}" has JSON values`);
      ops.push({ type: "add", flag });
      continue;
    }
    if (!same(typed(base, flag), typed(head, flag))) {
      throw unsupported(`The pull request edits the type or variants of "${flag}"`);
    }
    if (describeOf(base, flag) !== describeOf(head, flag)) {
      ops.push({ type: "describe", flag, description: describeOf(head, flag) });
    }
    if (!same(lifecycleOf(base, flag), lifecycleOf(head, flag))) {
      ops.push({ type: "lifecycle", flag, ...lifecycleOf(head, flag) });
    }
    for (const environment of head.environments) {
      const a = stateOf(base, flag, environment);
      const b = stateOf(head, flag, environment);
      if (!same(a.allow, b.allow) || !same(a.deny, b.deny)) {
        throw unsupported(`The pull request edits allow or deny keys of "${flag}" in "${environment}"`);
      }
      const op = { type: "set", flag, environment };
      if (a.enabled !== b.enabled) op.enabled = b.enabled;
      if (a.rollout !== b.rollout) op.rollout = b.rollout;
      if (!same(a.rule, b.rule)) {
        const bs = head.flags[flag]?.[environment];
        if (bs.serve !== void 0) op.serve = bs.serve;
        else if (bs.split !== void 0) op.split = bs.split;
        else throw unsupported(`The pull request removes serve or split of "${flag}" in "${environment}"`);
      }
      if (!same(a.targets, b.targets)) op.targets = (head.flags[flag]?.[environment]).targets ?? {};
      if (op.enabled !== void 0 || op.rollout !== void 0 || op.serve !== void 0 || op.split !== void 0 || op.targets !== void 0) ops.push(op);
    }
  }
  for (const flag of Object.keys(base.flags)) if (!Object.hasOwn(head.flags, flag)) ops.push({ type: "delete", flag });
  return ops;
}
function affectedEnvironments(file, ops) {
  const touched = /* @__PURE__ */ new Set();
  for (const op of ops) {
    if (op.type === "add") for (const env of file.environments) touched.add(env);
    else if (op.type === "set") touched.add(op.environment);
  }
  return file.environments.filter((env) => touched.has(env));
}
function parsed(check, name, text) {
  const r = check({ name, text });
  if (!r.data) throw new CompileError(r.problems);
  return r.data;
}
function replayWith(check, input) {
  const { name } = input;
  const head = parsed(check, name, input.head);
  if (input.base === void 0) {
    if (input.current === void 0) return { text: input.head, ops: [], applied: false };
    if (input.current === input.head) return { text: input.current, ops: [], applied: true };
    throw new ReplayConflict(void 0, void 0, `${name} was created on main in the meantime`);
  }
  if (input.current === void 0) throw new ReplayConflict(void 0, void 0, `${name} was deleted from main in the meantime`);
  const base = parsed(check, name, input.base);
  const ops = diffOps(base, head);
  if (input.current === input.base) return { text: input.head, ops, applied: input.head === input.current };
  let text = input.current;
  let cur = parsed(check, name, text);
  if (cur.project !== base.project || !same(cur.environments, base.environments)) {
    throw new ReplayConflict(void 0, void 0, `The environments of ${name} changed on main`);
  }
  const project = base.project;
  for (const op of ops) {
    const { flag } = op;
    switch (op.type) {
      case "add": {
        if (Object.hasOwn(cur.flags, flag)) {
          if (same(definition(cur, flag), definition(head, flag))) break;
          throw new ReplayConflict(flag, void 0, `The flag "${flag}" already exists on main with a different definition`);
        }
        const headBody = head.flags[flag] ?? {};
        const multivariate = headBody["type"] !== void 0;
        const states = {};
        for (const env of head.environments) {
          const s = headBody[env];
          states[env] = multivariate ? { enabled: s.enabled, serve: s.serve, split: s.split, targets: s.targets } : { enabled: s.enabled, rollout: s.rollout ?? 100 };
        }
        const { lifetime, expires } = lifecycleOf(head, flag);
        text = createFlagWith(check, text, {
          name,
          project,
          flag,
          description: describeOf(head, flag),
          lifetime: lifetime ?? void 0,
          expires: expires ?? void 0,
          ...multivariate ? {
            type: headBody["type"],
            variants: headBody["variants"],
            off: headBody["off"]
          } : {},
          states
        });
        break;
      }
      case "delete": {
        if (!Object.hasOwn(cur.flags, flag)) break;
        if (!same(definition(cur, flag), definition(base, flag))) {
          throw new ReplayConflict(flag, void 0, `The flag "${flag}" changed on main, so it cannot be deleted by this pull request`);
        }
        text = deleteFlagWith(check, text, { name, project, flag });
        break;
      }
      case "describe": {
        if (!Object.hasOwn(cur.flags, flag)) throw new ReplayConflict(flag, void 0, `The flag "${flag}" was deleted on main`);
        const now = describeOf(cur, flag);
        if (now === op.description) break;
        if (now !== describeOf(base, flag)) {
          throw new ReplayConflict(flag, void 0, `The description of "${flag}" changed on main`);
        }
        text = describeFlagWith(check, text, { name, project, flag, description: op.description });
        break;
      }
      case "lifecycle": {
        if (!Object.hasOwn(cur.flags, flag)) throw new ReplayConflict(flag, void 0, `The flag "${flag}" was deleted on main`);
        const now = lifecycleOf(cur, flag);
        const want = { lifetime: op.lifetime, expires: op.expires };
        if (same(now, want)) break;
        if (!same(now, lifecycleOf(base, flag))) {
          throw new ReplayConflict(flag, void 0, `The lifetime or expiry of "${flag}" changed on main`);
        }
        text = setLifecycleWith(check, text, { name, project, flag, ...want });
        break;
      }
      case "set": {
        const environment = op.environment;
        if (!Object.hasOwn(cur.flags, flag)) throw new ReplayConflict(flag, environment, `The flag "${flag}" was deleted on main`);
        const now = stateOf(cur, flag, environment);
        const was = stateOf(base, flag, environment);
        const pending = {};
        for (const key of ["enabled", "rollout"]) {
          const want = op[key];
          if (want === void 0 || now[key] === want) continue;
          if (now[key] !== was[key]) {
            throw new ReplayConflict(flag, environment, `"${flag}" in ${environment} changed on main (${key})`);
          }
          pending[key] = want;
        }
        if (op.serve !== void 0 || op.split !== void 0) {
          const want = norm({ enabled: true, ...op.serve !== void 0 ? { serve: op.serve } : { split: op.split } }).rule;
          if (!same(now.rule, want)) {
            if (!same(now.rule, was.rule)) throw new ReplayConflict(flag, environment, `"${flag}" in ${environment} changed on main (serve or split)`);
            if (op.serve !== void 0) pending.serve = op.serve;
            else if (op.split !== void 0) pending.split = op.split;
          }
        }
        if (op.targets !== void 0) {
          const want = sortedEntries(op.targets);
          if (!same(now.targets, want)) {
            if (!same(now.targets, was.targets)) throw new ReplayConflict(flag, environment, `"${flag}" in ${environment} changed on main (targets)`);
            pending.targets = op.targets;
          }
        }
        if (Object.keys(pending).length > 0) {
          text = setFlagWith(check, text, { name, project, env: environment, flag, ...pending });
        }
        break;
      }
    }
    cur = parsed(check, name, text);
  }
  return { text, ops, applied: text === input.current };
}

// src/flags/validator.generated.ts
var validate = validate20;
var pattern4 = new RegExp("^[a-z][a-z0-9]{0,30}$", "u");
var pattern6 = new RegExp("^[a-z][a-z0-9_]{0,62}$", "u");
function func1(str2) {
  const len = str2.length;
  let length = 0;
  let pos = 0;
  let value;
  while (pos < len) {
    length++;
    value = str2.charCodeAt(pos++);
    if (value >= 55296 && value <= 56319 && pos < len) {
      value = str2.charCodeAt(pos);
      if ((value & 64512) === 56320) pos++;
    }
  }
  return length;
}
var pattern7 = new RegExp("^(?:@[\\x21-\\x7E]{0,127}|[\\x21-\\x3F\\x41-\\x7E]{1,128})$", "u");
function validate21(data, { instancePath = "", parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {}) {
  let vErrors = null;
  let errors = 0;
  const evaluated0 = validate21.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = void 0;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = void 0;
  }
  if (data && typeof data == "object" && !Array.isArray(data)) {
    if (data.description === void 0) {
      const err0 = { instancePath, schemaPath: "#/required", keyword: "required", params: { missingProperty: "description" }, message: "must have required property 'description'" };
      if (vErrors === null) {
        vErrors = [err0];
      } else {
        vErrors.push(err0);
      }
      errors++;
    }
    if (data.keys === void 0) {
      const err1 = { instancePath, schemaPath: "#/required", keyword: "required", params: { missingProperty: "keys" }, message: "must have required property 'keys'" };
      if (vErrors === null) {
        vErrors = [err1];
      } else {
        vErrors.push(err1);
      }
      errors++;
    }
    for (const key0 in data) {
      if (!(key0 === "description" || key0 === "keys")) {
        const err2 = { instancePath, schemaPath: "#/additionalProperties", keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" };
        if (vErrors === null) {
          vErrors = [err2];
        } else {
          vErrors.push(err2);
        }
        errors++;
      }
    }
    if (data.description !== void 0) {
      let data0 = data.description;
      if (typeof data0 === "string") {
        if (func1(data0) > 300) {
          const err3 = { instancePath: instancePath + "/description", schemaPath: "#/properties/description/maxLength", keyword: "maxLength", params: { limit: 300 }, message: "must NOT have more than 300 characters" };
          if (vErrors === null) {
            vErrors = [err3];
          } else {
            vErrors.push(err3);
          }
          errors++;
        }
        if (func1(data0) < 1) {
          const err4 = { instancePath: instancePath + "/description", schemaPath: "#/properties/description/minLength", keyword: "minLength", params: { limit: 1 }, message: "must NOT have fewer than 1 characters" };
          if (vErrors === null) {
            vErrors = [err4];
          } else {
            vErrors.push(err4);
          }
          errors++;
        }
      } else {
        const err5 = { instancePath: instancePath + "/description", schemaPath: "#/properties/description/type", keyword: "type", params: { type: "string" }, message: "must be string" };
        if (vErrors === null) {
          vErrors = [err5];
        } else {
          vErrors.push(err5);
        }
        errors++;
      }
    }
    if (data.keys !== void 0) {
      let data1 = data.keys;
      if (Array.isArray(data1)) {
        if (data1.length > 500) {
          const err6 = { instancePath: instancePath + "/keys", schemaPath: "#/$defs/keysOrRefs/maxItems", keyword: "maxItems", params: { limit: 500 }, message: "must NOT have more than 500 items" };
          if (vErrors === null) {
            vErrors = [err6];
          } else {
            vErrors.push(err6);
          }
          errors++;
        }
        const len0 = data1.length;
        for (let i0 = 0; i0 < len0; i0++) {
          let data2 = data1[i0];
          if (typeof data2 === "string") {
            if (!pattern7.test(data2)) {
              const err7 = { instancePath: instancePath + "/keys/" + i0, schemaPath: "#/$defs/keysOrRefs/items/pattern", keyword: "pattern", params: { pattern: "^(?:@[\\x21-\\x7E]{0,127}|[\\x21-\\x3F\\x41-\\x7E]{1,128})$" }, message: 'must match pattern "^(?:@[\\x21-\\x7E]{0,127}|[\\x21-\\x3F\\x41-\\x7E]{1,128})$"' };
              if (vErrors === null) {
                vErrors = [err7];
              } else {
                vErrors.push(err7);
              }
              errors++;
            }
          } else {
            const err8 = { instancePath: instancePath + "/keys/" + i0, schemaPath: "#/$defs/keysOrRefs/items/type", keyword: "type", params: { type: "string" }, message: "must be string" };
            if (vErrors === null) {
              vErrors = [err8];
            } else {
              vErrors.push(err8);
            }
            errors++;
          }
        }
        let i1 = data1.length;
        let j0;
        if (i1 > 1) {
          const indices0 = {};
          for (; i1--; ) {
            let item0 = data1[i1];
            if (typeof item0 !== "string") {
              continue;
            }
            if (typeof indices0[item0] == "number") {
              j0 = indices0[item0];
              const err9 = { instancePath: instancePath + "/keys", schemaPath: "#/$defs/keysOrRefs/uniqueItems", keyword: "uniqueItems", params: { i: i1, j: j0 }, message: "must NOT have duplicate items (items ## " + j0 + " and " + i1 + " are identical)" };
              if (vErrors === null) {
                vErrors = [err9];
              } else {
                vErrors.push(err9);
              }
              errors++;
              break;
            }
            indices0[item0] = i1;
          }
        }
      } else {
        const err10 = { instancePath: instancePath + "/keys", schemaPath: "#/$defs/keysOrRefs/type", keyword: "type", params: { type: "array" }, message: "must be array" };
        if (vErrors === null) {
          vErrors = [err10];
        } else {
          vErrors.push(err10);
        }
        errors++;
      }
    }
  } else {
    const err11 = { instancePath, schemaPath: "#/type", keyword: "type", params: { type: "object" }, message: "must be object" };
    if (vErrors === null) {
      vErrors = [err11];
    } else {
      vErrors.push(err11);
    }
    errors++;
  }
  validate21.errors = vErrors;
  return errors === 0;
}
validate21.evaluated = { "props": true, "dynamicProps": false, "dynamicItems": false };
var schema34 = { "type": "object", "required": ["description"], "properties": { "description": { "type": "string", "minLength": 1, "maxLength": 300 }, "lifetime": { "enum": ["temporary", "permanent"] }, "expires": { "type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}$" }, "type": { "enum": ["boolean", "string", "number", "json"] }, "variants": { "type": "object", "minProperties": 2, "maxProperties": 20, "propertyNames": { "pattern": "^[a-z][a-z0-9_]{0,30}$" } }, "off": { "type": "string", "pattern": "^[a-z][a-z0-9_]{0,30}$" } }, "patternProperties": { "^(?!(?:description|lifetime|expires|type|variants|off)$)[a-z][a-z0-9]{0,30}$": { "$ref": "#/$defs/state" } }, "additionalProperties": false };
var pattern9 = new RegExp("^(?!(?:description|lifetime|expires|type|variants|off)$)[a-z][a-z0-9]{0,30}$", "u");
var pattern10 = new RegExp("^\\d{4}-\\d{2}-\\d{2}$", "u");
var pattern11 = new RegExp("^[a-z][a-z0-9_]{0,30}$", "u");
function validate24(data, { instancePath = "", parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {}) {
  let vErrors = null;
  let errors = 0;
  const evaluated0 = validate24.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = void 0;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = void 0;
  }
  if (data && typeof data == "object" && !Array.isArray(data)) {
    if (data.enabled === void 0) {
      const err0 = { instancePath, schemaPath: "#/required", keyword: "required", params: { missingProperty: "enabled" }, message: "must have required property 'enabled'" };
      if (vErrors === null) {
        vErrors = [err0];
      } else {
        vErrors.push(err0);
      }
      errors++;
    }
    for (const key0 in data) {
      if (!(key0 === "enabled" || key0 === "rollout" || key0 === "allow" || key0 === "deny" || key0 === "serve" || key0 === "split" || key0 === "targets")) {
        const err1 = { instancePath, schemaPath: "#/additionalProperties", keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" };
        if (vErrors === null) {
          vErrors = [err1];
        } else {
          vErrors.push(err1);
        }
        errors++;
      }
    }
    if (data.enabled !== void 0) {
      if (typeof data.enabled !== "boolean") {
        const err2 = { instancePath: instancePath + "/enabled", schemaPath: "#/properties/enabled/type", keyword: "type", params: { type: "boolean" }, message: "must be boolean" };
        if (vErrors === null) {
          vErrors = [err2];
        } else {
          vErrors.push(err2);
        }
        errors++;
      }
    }
    if (data.rollout !== void 0) {
      let data1 = data.rollout;
      if (!(typeof data1 == "number" && (!(data1 % 1) && !isNaN(data1)) && isFinite(data1))) {
        const err3 = { instancePath: instancePath + "/rollout", schemaPath: "#/properties/rollout/type", keyword: "type", params: { type: "integer" }, message: "must be integer" };
        if (vErrors === null) {
          vErrors = [err3];
        } else {
          vErrors.push(err3);
        }
        errors++;
      }
      if (typeof data1 == "number" && isFinite(data1)) {
        if (data1 > 100 || isNaN(data1)) {
          const err4 = { instancePath: instancePath + "/rollout", schemaPath: "#/properties/rollout/maximum", keyword: "maximum", params: { comparison: "<=", limit: 100 }, message: "must be <= 100" };
          if (vErrors === null) {
            vErrors = [err4];
          } else {
            vErrors.push(err4);
          }
          errors++;
        }
        if (data1 < 0 || isNaN(data1)) {
          const err5 = { instancePath: instancePath + "/rollout", schemaPath: "#/properties/rollout/minimum", keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" };
          if (vErrors === null) {
            vErrors = [err5];
          } else {
            vErrors.push(err5);
          }
          errors++;
        }
      }
    }
    if (data.allow !== void 0) {
      let data2 = data.allow;
      if (Array.isArray(data2)) {
        if (data2.length > 500) {
          const err6 = { instancePath: instancePath + "/allow", schemaPath: "#/$defs/keysOrRefs/maxItems", keyword: "maxItems", params: { limit: 500 }, message: "must NOT have more than 500 items" };
          if (vErrors === null) {
            vErrors = [err6];
          } else {
            vErrors.push(err6);
          }
          errors++;
        }
        const len0 = data2.length;
        for (let i0 = 0; i0 < len0; i0++) {
          let data3 = data2[i0];
          if (typeof data3 === "string") {
            if (!pattern7.test(data3)) {
              const err7 = { instancePath: instancePath + "/allow/" + i0, schemaPath: "#/$defs/keysOrRefs/items/pattern", keyword: "pattern", params: { pattern: "^(?:@[\\x21-\\x7E]{0,127}|[\\x21-\\x3F\\x41-\\x7E]{1,128})$" }, message: 'must match pattern "^(?:@[\\x21-\\x7E]{0,127}|[\\x21-\\x3F\\x41-\\x7E]{1,128})$"' };
              if (vErrors === null) {
                vErrors = [err7];
              } else {
                vErrors.push(err7);
              }
              errors++;
            }
          } else {
            const err8 = { instancePath: instancePath + "/allow/" + i0, schemaPath: "#/$defs/keysOrRefs/items/type", keyword: "type", params: { type: "string" }, message: "must be string" };
            if (vErrors === null) {
              vErrors = [err8];
            } else {
              vErrors.push(err8);
            }
            errors++;
          }
        }
        let i1 = data2.length;
        let j0;
        if (i1 > 1) {
          const indices0 = {};
          for (; i1--; ) {
            let item0 = data2[i1];
            if (typeof item0 !== "string") {
              continue;
            }
            if (typeof indices0[item0] == "number") {
              j0 = indices0[item0];
              const err9 = { instancePath: instancePath + "/allow", schemaPath: "#/$defs/keysOrRefs/uniqueItems", keyword: "uniqueItems", params: { i: i1, j: j0 }, message: "must NOT have duplicate items (items ## " + j0 + " and " + i1 + " are identical)" };
              if (vErrors === null) {
                vErrors = [err9];
              } else {
                vErrors.push(err9);
              }
              errors++;
              break;
            }
            indices0[item0] = i1;
          }
        }
      } else {
        const err10 = { instancePath: instancePath + "/allow", schemaPath: "#/$defs/keysOrRefs/type", keyword: "type", params: { type: "array" }, message: "must be array" };
        if (vErrors === null) {
          vErrors = [err10];
        } else {
          vErrors.push(err10);
        }
        errors++;
      }
    }
    if (data.deny !== void 0) {
      let data4 = data.deny;
      if (Array.isArray(data4)) {
        if (data4.length > 500) {
          const err11 = { instancePath: instancePath + "/deny", schemaPath: "#/$defs/keysOrRefs/maxItems", keyword: "maxItems", params: { limit: 500 }, message: "must NOT have more than 500 items" };
          if (vErrors === null) {
            vErrors = [err11];
          } else {
            vErrors.push(err11);
          }
          errors++;
        }
        const len1 = data4.length;
        for (let i2 = 0; i2 < len1; i2++) {
          let data5 = data4[i2];
          if (typeof data5 === "string") {
            if (!pattern7.test(data5)) {
              const err12 = { instancePath: instancePath + "/deny/" + i2, schemaPath: "#/$defs/keysOrRefs/items/pattern", keyword: "pattern", params: { pattern: "^(?:@[\\x21-\\x7E]{0,127}|[\\x21-\\x3F\\x41-\\x7E]{1,128})$" }, message: 'must match pattern "^(?:@[\\x21-\\x7E]{0,127}|[\\x21-\\x3F\\x41-\\x7E]{1,128})$"' };
              if (vErrors === null) {
                vErrors = [err12];
              } else {
                vErrors.push(err12);
              }
              errors++;
            }
          } else {
            const err13 = { instancePath: instancePath + "/deny/" + i2, schemaPath: "#/$defs/keysOrRefs/items/type", keyword: "type", params: { type: "string" }, message: "must be string" };
            if (vErrors === null) {
              vErrors = [err13];
            } else {
              vErrors.push(err13);
            }
            errors++;
          }
        }
        let i3 = data4.length;
        let j1;
        if (i3 > 1) {
          const indices1 = {};
          for (; i3--; ) {
            let item1 = data4[i3];
            if (typeof item1 !== "string") {
              continue;
            }
            if (typeof indices1[item1] == "number") {
              j1 = indices1[item1];
              const err14 = { instancePath: instancePath + "/deny", schemaPath: "#/$defs/keysOrRefs/uniqueItems", keyword: "uniqueItems", params: { i: i3, j: j1 }, message: "must NOT have duplicate items (items ## " + j1 + " and " + i3 + " are identical)" };
              if (vErrors === null) {
                vErrors = [err14];
              } else {
                vErrors.push(err14);
              }
              errors++;
              break;
            }
            indices1[item1] = i3;
          }
        }
      } else {
        const err15 = { instancePath: instancePath + "/deny", schemaPath: "#/$defs/keysOrRefs/type", keyword: "type", params: { type: "array" }, message: "must be array" };
        if (vErrors === null) {
          vErrors = [err15];
        } else {
          vErrors.push(err15);
        }
        errors++;
      }
    }
    if (data.serve !== void 0) {
      let data6 = data.serve;
      if (typeof data6 === "string") {
        if (!pattern11.test(data6)) {
          const err16 = { instancePath: instancePath + "/serve", schemaPath: "#/properties/serve/pattern", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9_]{0,30}$" }, message: 'must match pattern "^[a-z][a-z0-9_]{0,30}$"' };
          if (vErrors === null) {
            vErrors = [err16];
          } else {
            vErrors.push(err16);
          }
          errors++;
        }
      } else {
        const err17 = { instancePath: instancePath + "/serve", schemaPath: "#/properties/serve/type", keyword: "type", params: { type: "string" }, message: "must be string" };
        if (vErrors === null) {
          vErrors = [err17];
        } else {
          vErrors.push(err17);
        }
        errors++;
      }
    }
    if (data.split !== void 0) {
      let data7 = data.split;
      if (data7 && typeof data7 == "object" && !Array.isArray(data7)) {
        if (Object.keys(data7).length > 20) {
          const err18 = { instancePath: instancePath + "/split", schemaPath: "#/properties/split/maxProperties", keyword: "maxProperties", params: { limit: 20 }, message: "must NOT have more than 20 properties" };
          if (vErrors === null) {
            vErrors = [err18];
          } else {
            vErrors.push(err18);
          }
          errors++;
        }
        if (Object.keys(data7).length < 1) {
          const err19 = { instancePath: instancePath + "/split", schemaPath: "#/properties/split/minProperties", keyword: "minProperties", params: { limit: 1 }, message: "must NOT have fewer than 1 properties" };
          if (vErrors === null) {
            vErrors = [err19];
          } else {
            vErrors.push(err19);
          }
          errors++;
        }
        for (const key1 in data7) {
          const _errs20 = errors;
          if (typeof key1 === "string") {
            if (!pattern11.test(key1)) {
              const err20 = { instancePath: instancePath + "/split", schemaPath: "#/properties/split/propertyNames/pattern", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9_]{0,30}$" }, message: 'must match pattern "^[a-z][a-z0-9_]{0,30}$"', propertyName: key1 };
              if (vErrors === null) {
                vErrors = [err20];
              } else {
                vErrors.push(err20);
              }
              errors++;
            }
          }
          var valid9 = _errs20 === errors;
          if (!valid9) {
            const err21 = { instancePath: instancePath + "/split", schemaPath: "#/properties/split/propertyNames", keyword: "propertyNames", params: { propertyName: key1 }, message: "property name must be valid" };
            if (vErrors === null) {
              vErrors = [err21];
            } else {
              vErrors.push(err21);
            }
            errors++;
          }
        }
        for (const key2 in data7) {
          let data8 = data7[key2];
          if (!(typeof data8 == "number" && (!(data8 % 1) && !isNaN(data8)) && isFinite(data8))) {
            const err22 = { instancePath: instancePath + "/split/" + key2.replace(/~/g, "~0").replace(/\//g, "~1"), schemaPath: "#/properties/split/additionalProperties/type", keyword: "type", params: { type: "integer" }, message: "must be integer" };
            if (vErrors === null) {
              vErrors = [err22];
            } else {
              vErrors.push(err22);
            }
            errors++;
          }
          if (typeof data8 == "number" && isFinite(data8)) {
            if (data8 > 100 || isNaN(data8)) {
              const err23 = { instancePath: instancePath + "/split/" + key2.replace(/~/g, "~0").replace(/\//g, "~1"), schemaPath: "#/properties/split/additionalProperties/maximum", keyword: "maximum", params: { comparison: "<=", limit: 100 }, message: "must be <= 100" };
              if (vErrors === null) {
                vErrors = [err23];
              } else {
                vErrors.push(err23);
              }
              errors++;
            }
            if (data8 < 0 || isNaN(data8)) {
              const err24 = { instancePath: instancePath + "/split/" + key2.replace(/~/g, "~0").replace(/\//g, "~1"), schemaPath: "#/properties/split/additionalProperties/minimum", keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" };
              if (vErrors === null) {
                vErrors = [err24];
              } else {
                vErrors.push(err24);
              }
              errors++;
            }
          }
        }
      } else {
        const err25 = { instancePath: instancePath + "/split", schemaPath: "#/properties/split/type", keyword: "type", params: { type: "object" }, message: "must be object" };
        if (vErrors === null) {
          vErrors = [err25];
        } else {
          vErrors.push(err25);
        }
        errors++;
      }
    }
    if (data.targets !== void 0) {
      let data9 = data.targets;
      if (data9 && typeof data9 == "object" && !Array.isArray(data9)) {
        if (Object.keys(data9).length > 20) {
          const err26 = { instancePath: instancePath + "/targets", schemaPath: "#/properties/targets/maxProperties", keyword: "maxProperties", params: { limit: 20 }, message: "must NOT have more than 20 properties" };
          if (vErrors === null) {
            vErrors = [err26];
          } else {
            vErrors.push(err26);
          }
          errors++;
        }
        for (const key3 in data9) {
          const _errs26 = errors;
          if (typeof key3 === "string") {
            if (!pattern11.test(key3)) {
              const err27 = { instancePath: instancePath + "/targets", schemaPath: "#/properties/targets/propertyNames/pattern", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9_]{0,30}$" }, message: 'must match pattern "^[a-z][a-z0-9_]{0,30}$"', propertyName: key3 };
              if (vErrors === null) {
                vErrors = [err27];
              } else {
                vErrors.push(err27);
              }
              errors++;
            }
          }
          var valid11 = _errs26 === errors;
          if (!valid11) {
            const err28 = { instancePath: instancePath + "/targets", schemaPath: "#/properties/targets/propertyNames", keyword: "propertyNames", params: { propertyName: key3 }, message: "property name must be valid" };
            if (vErrors === null) {
              vErrors = [err28];
            } else {
              vErrors.push(err28);
            }
            errors++;
          }
        }
        for (const key4 in data9) {
          let data10 = data9[key4];
          if (Array.isArray(data10)) {
            if (data10.length > 500) {
              const err29 = { instancePath: instancePath + "/targets/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), schemaPath: "#/$defs/keysOrRefs/maxItems", keyword: "maxItems", params: { limit: 500 }, message: "must NOT have more than 500 items" };
              if (vErrors === null) {
                vErrors = [err29];
              } else {
                vErrors.push(err29);
              }
              errors++;
            }
            const len2 = data10.length;
            for (let i4 = 0; i4 < len2; i4++) {
              let data11 = data10[i4];
              if (typeof data11 === "string") {
                if (!pattern7.test(data11)) {
                  const err30 = { instancePath: instancePath + "/targets/" + key4.replace(/~/g, "~0").replace(/\//g, "~1") + "/" + i4, schemaPath: "#/$defs/keysOrRefs/items/pattern", keyword: "pattern", params: { pattern: "^(?:@[\\x21-\\x7E]{0,127}|[\\x21-\\x3F\\x41-\\x7E]{1,128})$" }, message: 'must match pattern "^(?:@[\\x21-\\x7E]{0,127}|[\\x21-\\x3F\\x41-\\x7E]{1,128})$"' };
                  if (vErrors === null) {
                    vErrors = [err30];
                  } else {
                    vErrors.push(err30);
                  }
                  errors++;
                }
              } else {
                const err31 = { instancePath: instancePath + "/targets/" + key4.replace(/~/g, "~0").replace(/\//g, "~1") + "/" + i4, schemaPath: "#/$defs/keysOrRefs/items/type", keyword: "type", params: { type: "string" }, message: "must be string" };
                if (vErrors === null) {
                  vErrors = [err31];
                } else {
                  vErrors.push(err31);
                }
                errors++;
              }
            }
            let i5 = data10.length;
            let j2;
            if (i5 > 1) {
              const indices2 = {};
              for (; i5--; ) {
                let item2 = data10[i5];
                if (typeof item2 !== "string") {
                  continue;
                }
                if (typeof indices2[item2] == "number") {
                  j2 = indices2[item2];
                  const err32 = { instancePath: instancePath + "/targets/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), schemaPath: "#/$defs/keysOrRefs/uniqueItems", keyword: "uniqueItems", params: { i: i5, j: j2 }, message: "must NOT have duplicate items (items ## " + j2 + " and " + i5 + " are identical)" };
                  if (vErrors === null) {
                    vErrors = [err32];
                  } else {
                    vErrors.push(err32);
                  }
                  errors++;
                  break;
                }
                indices2[item2] = i5;
              }
            }
          } else {
            const err33 = { instancePath: instancePath + "/targets/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), schemaPath: "#/$defs/keysOrRefs/type", keyword: "type", params: { type: "array" }, message: "must be array" };
            if (vErrors === null) {
              vErrors = [err33];
            } else {
              vErrors.push(err33);
            }
            errors++;
          }
        }
      } else {
        const err34 = { instancePath: instancePath + "/targets", schemaPath: "#/properties/targets/type", keyword: "type", params: { type: "object" }, message: "must be object" };
        if (vErrors === null) {
          vErrors = [err34];
        } else {
          vErrors.push(err34);
        }
        errors++;
      }
    }
  } else {
    const err35 = { instancePath, schemaPath: "#/type", keyword: "type", params: { type: "object" }, message: "must be object" };
    if (vErrors === null) {
      vErrors = [err35];
    } else {
      vErrors.push(err35);
    }
    errors++;
  }
  validate24.errors = vErrors;
  return errors === 0;
}
validate24.evaluated = { "props": true, "dynamicProps": false, "dynamicItems": false };
function validate23(data, { instancePath = "", parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {}) {
  let vErrors = null;
  let errors = 0;
  const evaluated0 = validate23.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = void 0;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = void 0;
  }
  if (data && typeof data == "object" && !Array.isArray(data)) {
    if (data.description === void 0) {
      const err0 = { instancePath, schemaPath: "#/required", keyword: "required", params: { missingProperty: "description" }, message: "must have required property 'description'" };
      if (vErrors === null) {
        vErrors = [err0];
      } else {
        vErrors.push(err0);
      }
      errors++;
    }
    for (const key0 in data) {
      if (!(key0 === "description" || key0 === "lifetime" || key0 === "expires" || key0 === "type" || key0 === "variants" || key0 === "off" || pattern9.test(key0))) {
        const err1 = { instancePath, schemaPath: "#/additionalProperties", keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" };
        if (vErrors === null) {
          vErrors = [err1];
        } else {
          vErrors.push(err1);
        }
        errors++;
      }
    }
    if (data.description !== void 0) {
      let data0 = data.description;
      if (typeof data0 === "string") {
        if (func1(data0) > 300) {
          const err2 = { instancePath: instancePath + "/description", schemaPath: "#/properties/description/maxLength", keyword: "maxLength", params: { limit: 300 }, message: "must NOT have more than 300 characters" };
          if (vErrors === null) {
            vErrors = [err2];
          } else {
            vErrors.push(err2);
          }
          errors++;
        }
        if (func1(data0) < 1) {
          const err3 = { instancePath: instancePath + "/description", schemaPath: "#/properties/description/minLength", keyword: "minLength", params: { limit: 1 }, message: "must NOT have fewer than 1 characters" };
          if (vErrors === null) {
            vErrors = [err3];
          } else {
            vErrors.push(err3);
          }
          errors++;
        }
      } else {
        const err4 = { instancePath: instancePath + "/description", schemaPath: "#/properties/description/type", keyword: "type", params: { type: "string" }, message: "must be string" };
        if (vErrors === null) {
          vErrors = [err4];
        } else {
          vErrors.push(err4);
        }
        errors++;
      }
    }
    if (data.lifetime !== void 0) {
      let data1 = data.lifetime;
      if (!(data1 === "temporary" || data1 === "permanent")) {
        const err5 = { instancePath: instancePath + "/lifetime", schemaPath: "#/properties/lifetime/enum", keyword: "enum", params: { allowedValues: schema34.properties.lifetime.enum }, message: "must be equal to one of the allowed values" };
        if (vErrors === null) {
          vErrors = [err5];
        } else {
          vErrors.push(err5);
        }
        errors++;
      }
    }
    if (data.expires !== void 0) {
      let data2 = data.expires;
      if (typeof data2 === "string") {
        if (!pattern10.test(data2)) {
          const err6 = { instancePath: instancePath + "/expires", schemaPath: "#/properties/expires/pattern", keyword: "pattern", params: { pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, message: 'must match pattern "^\\d{4}-\\d{2}-\\d{2}$"' };
          if (vErrors === null) {
            vErrors = [err6];
          } else {
            vErrors.push(err6);
          }
          errors++;
        }
      } else {
        const err7 = { instancePath: instancePath + "/expires", schemaPath: "#/properties/expires/type", keyword: "type", params: { type: "string" }, message: "must be string" };
        if (vErrors === null) {
          vErrors = [err7];
        } else {
          vErrors.push(err7);
        }
        errors++;
      }
    }
    if (data.type !== void 0) {
      let data3 = data.type;
      if (!(data3 === "boolean" || data3 === "string" || data3 === "number" || data3 === "json")) {
        const err8 = { instancePath: instancePath + "/type", schemaPath: "#/properties/type/enum", keyword: "enum", params: { allowedValues: schema34.properties.type.enum }, message: "must be equal to one of the allowed values" };
        if (vErrors === null) {
          vErrors = [err8];
        } else {
          vErrors.push(err8);
        }
        errors++;
      }
    }
    if (data.variants !== void 0) {
      let data4 = data.variants;
      if (data4 && typeof data4 == "object" && !Array.isArray(data4)) {
        if (Object.keys(data4).length > 20) {
          const err9 = { instancePath: instancePath + "/variants", schemaPath: "#/properties/variants/maxProperties", keyword: "maxProperties", params: { limit: 20 }, message: "must NOT have more than 20 properties" };
          if (vErrors === null) {
            vErrors = [err9];
          } else {
            vErrors.push(err9);
          }
          errors++;
        }
        if (Object.keys(data4).length < 2) {
          const err10 = { instancePath: instancePath + "/variants", schemaPath: "#/properties/variants/minProperties", keyword: "minProperties", params: { limit: 2 }, message: "must NOT have fewer than 2 properties" };
          if (vErrors === null) {
            vErrors = [err10];
          } else {
            vErrors.push(err10);
          }
          errors++;
        }
        for (const key1 in data4) {
          const _errs10 = errors;
          if (typeof key1 === "string") {
            if (!pattern11.test(key1)) {
              const err11 = { instancePath: instancePath + "/variants", schemaPath: "#/properties/variants/propertyNames/pattern", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9_]{0,30}$" }, message: 'must match pattern "^[a-z][a-z0-9_]{0,30}$"', propertyName: key1 };
              if (vErrors === null) {
                vErrors = [err11];
              } else {
                vErrors.push(err11);
              }
              errors++;
            }
          }
          var valid1 = _errs10 === errors;
          if (!valid1) {
            const err12 = { instancePath: instancePath + "/variants", schemaPath: "#/properties/variants/propertyNames", keyword: "propertyNames", params: { propertyName: key1 }, message: "property name must be valid" };
            if (vErrors === null) {
              vErrors = [err12];
            } else {
              vErrors.push(err12);
            }
            errors++;
          }
        }
      } else {
        const err13 = { instancePath: instancePath + "/variants", schemaPath: "#/properties/variants/type", keyword: "type", params: { type: "object" }, message: "must be object" };
        if (vErrors === null) {
          vErrors = [err13];
        } else {
          vErrors.push(err13);
        }
        errors++;
      }
    }
    if (data.off !== void 0) {
      let data5 = data.off;
      if (typeof data5 === "string") {
        if (!pattern11.test(data5)) {
          const err14 = { instancePath: instancePath + "/off", schemaPath: "#/properties/off/pattern", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9_]{0,30}$" }, message: 'must match pattern "^[a-z][a-z0-9_]{0,30}$"' };
          if (vErrors === null) {
            vErrors = [err14];
          } else {
            vErrors.push(err14);
          }
          errors++;
        }
      } else {
        const err15 = { instancePath: instancePath + "/off", schemaPath: "#/properties/off/type", keyword: "type", params: { type: "string" }, message: "must be string" };
        if (vErrors === null) {
          vErrors = [err15];
        } else {
          vErrors.push(err15);
        }
        errors++;
      }
    }
    for (const key2 in data) {
      if (pattern9.test(key2)) {
        if (!validate24(data[key2], { instancePath: instancePath + "/" + key2.replace(/~/g, "~0").replace(/\//g, "~1"), parentData: data, parentDataProperty: key2, rootData, dynamicAnchors })) {
          vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
          errors = vErrors.length;
        }
      }
    }
  } else {
    const err16 = { instancePath, schemaPath: "#/type", keyword: "type", params: { type: "object" }, message: "must be object" };
    if (vErrors === null) {
      vErrors = [err16];
    } else {
      vErrors.push(err16);
    }
    errors++;
  }
  validate23.errors = vErrors;
  return errors === 0;
}
validate23.evaluated = { "props": true, "dynamicProps": false, "dynamicItems": false };
function validate20(data, { instancePath = "", parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {}) {
  ;
  let vErrors = null;
  let errors = 0;
  const evaluated0 = validate20.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = void 0;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = void 0;
  }
  if (data && typeof data == "object" && !Array.isArray(data)) {
    if (data.project === void 0) {
      const err0 = { instancePath, schemaPath: "#/required", keyword: "required", params: { missingProperty: "project" }, message: "must have required property 'project'" };
      if (vErrors === null) {
        vErrors = [err0];
      } else {
        vErrors.push(err0);
      }
      errors++;
    }
    if (data.environments === void 0) {
      const err1 = { instancePath, schemaPath: "#/required", keyword: "required", params: { missingProperty: "environments" }, message: "must have required property 'environments'" };
      if (vErrors === null) {
        vErrors = [err1];
      } else {
        vErrors.push(err1);
      }
      errors++;
    }
    if (data.flags === void 0) {
      const err2 = { instancePath, schemaPath: "#/required", keyword: "required", params: { missingProperty: "flags" }, message: "must have required property 'flags'" };
      if (vErrors === null) {
        vErrors = [err2];
      } else {
        vErrors.push(err2);
      }
      errors++;
    }
    for (const key0 in data) {
      if (!(key0 === "project" || key0 === "environments" || key0 === "segments" || key0 === "flags")) {
        const err3 = { instancePath, schemaPath: "#/additionalProperties", keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" };
        if (vErrors === null) {
          vErrors = [err3];
        } else {
          vErrors.push(err3);
        }
        errors++;
      }
    }
    if (data.project !== void 0) {
      let data0 = data.project;
      if (typeof data0 === "string") {
        if (!pattern4.test(data0)) {
          const err4 = { instancePath: instancePath + "/project", schemaPath: "#/properties/project/pattern", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9]{0,30}$" }, message: 'must match pattern "^[a-z][a-z0-9]{0,30}$"' };
          if (vErrors === null) {
            vErrors = [err4];
          } else {
            vErrors.push(err4);
          }
          errors++;
        }
      } else {
        const err5 = { instancePath: instancePath + "/project", schemaPath: "#/properties/project/type", keyword: "type", params: { type: "string" }, message: "must be string" };
        if (vErrors === null) {
          vErrors = [err5];
        } else {
          vErrors.push(err5);
        }
        errors++;
      }
    }
    if (data.environments !== void 0) {
      let data1 = data.environments;
      if (Array.isArray(data1)) {
        if (data1.length < 1) {
          const err6 = { instancePath: instancePath + "/environments", schemaPath: "#/properties/environments/minItems", keyword: "minItems", params: { limit: 1 }, message: "must NOT have fewer than 1 items" };
          if (vErrors === null) {
            vErrors = [err6];
          } else {
            vErrors.push(err6);
          }
          errors++;
        }
        const len0 = data1.length;
        for (let i0 = 0; i0 < len0; i0++) {
          let data2 = data1[i0];
          const _errs8 = errors;
          const _errs9 = errors;
          if (!(data2 === "description" || data2 === "lifetime" || data2 === "expires" || data2 === "type" || data2 === "variants" || data2 === "off")) {
            const err7 = {};
            if (vErrors === null) {
              vErrors = [err7];
            } else {
              vErrors.push(err7);
            }
            errors++;
          }
          var valid3 = _errs9 === errors;
          if (valid3) {
            const err8 = { instancePath: instancePath + "/environments/" + i0, schemaPath: "#/properties/environments/items/not", keyword: "not", params: {}, message: "must NOT be valid" };
            if (vErrors === null) {
              vErrors = [err8];
            } else {
              vErrors.push(err8);
            }
            errors++;
          } else {
            errors = _errs8;
            if (vErrors !== null) {
              if (_errs8) {
                vErrors.length = _errs8;
              } else {
                vErrors = null;
              }
            }
          }
          if (typeof data2 === "string") {
            if (!pattern4.test(data2)) {
              const err9 = { instancePath: instancePath + "/environments/" + i0, schemaPath: "#/properties/environments/items/pattern", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9]{0,30}$" }, message: 'must match pattern "^[a-z][a-z0-9]{0,30}$"' };
              if (vErrors === null) {
                vErrors = [err9];
              } else {
                vErrors.push(err9);
              }
              errors++;
            }
          } else {
            const err10 = { instancePath: instancePath + "/environments/" + i0, schemaPath: "#/properties/environments/items/type", keyword: "type", params: { type: "string" }, message: "must be string" };
            if (vErrors === null) {
              vErrors = [err10];
            } else {
              vErrors.push(err10);
            }
            errors++;
          }
        }
        let i1 = data1.length;
        let j0;
        if (i1 > 1) {
          const indices0 = {};
          for (; i1--; ) {
            let item0 = data1[i1];
            if (typeof item0 !== "string") {
              continue;
            }
            if (typeof indices0[item0] == "number") {
              j0 = indices0[item0];
              const err11 = { instancePath: instancePath + "/environments", schemaPath: "#/properties/environments/uniqueItems", keyword: "uniqueItems", params: { i: i1, j: j0 }, message: "must NOT have duplicate items (items ## " + j0 + " and " + i1 + " are identical)" };
              if (vErrors === null) {
                vErrors = [err11];
              } else {
                vErrors.push(err11);
              }
              errors++;
              break;
            }
            indices0[item0] = i1;
          }
        }
      } else {
        const err12 = { instancePath: instancePath + "/environments", schemaPath: "#/properties/environments/type", keyword: "type", params: { type: "array" }, message: "must be array" };
        if (vErrors === null) {
          vErrors = [err12];
        } else {
          vErrors.push(err12);
        }
        errors++;
      }
    }
    if (data.segments !== void 0) {
      let data3 = data.segments;
      if (data3 && typeof data3 == "object" && !Array.isArray(data3)) {
        for (const key1 in data3) {
          const _errs12 = errors;
          if (typeof key1 === "string") {
            if (!pattern6.test(key1)) {
              const err13 = { instancePath: instancePath + "/segments", schemaPath: "#/properties/segments/propertyNames/pattern", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9_]{0,62}$" }, message: 'must match pattern "^[a-z][a-z0-9_]{0,62}$"', propertyName: key1 };
              if (vErrors === null) {
                vErrors = [err13];
              } else {
                vErrors.push(err13);
              }
              errors++;
            }
          }
          var valid5 = _errs12 === errors;
          if (!valid5) {
            const err14 = { instancePath: instancePath + "/segments", schemaPath: "#/properties/segments/propertyNames", keyword: "propertyNames", params: { propertyName: key1 }, message: "property name must be valid" };
            if (vErrors === null) {
              vErrors = [err14];
            } else {
              vErrors.push(err14);
            }
            errors++;
          }
        }
        for (const key2 in data3) {
          if (!validate21(data3[key2], { instancePath: instancePath + "/segments/" + key2.replace(/~/g, "~0").replace(/\//g, "~1"), parentData: data3, parentDataProperty: key2, rootData, dynamicAnchors })) {
            vErrors = vErrors === null ? validate21.errors : vErrors.concat(validate21.errors);
            errors = vErrors.length;
          }
        }
      } else {
        const err15 = { instancePath: instancePath + "/segments", schemaPath: "#/properties/segments/type", keyword: "type", params: { type: "object" }, message: "must be object" };
        if (vErrors === null) {
          vErrors = [err15];
        } else {
          vErrors.push(err15);
        }
        errors++;
      }
    }
    if (data.flags !== void 0) {
      let data5 = data.flags;
      if (data5 && typeof data5 == "object" && !Array.isArray(data5)) {
        if (Object.keys(data5).length > 200) {
          const err16 = { instancePath: instancePath + "/flags", schemaPath: "#/properties/flags/maxProperties", keyword: "maxProperties", params: { limit: 200 }, message: "must NOT have more than 200 properties" };
          if (vErrors === null) {
            vErrors = [err16];
          } else {
            vErrors.push(err16);
          }
          errors++;
        }
        for (const key3 in data5) {
          const _errs17 = errors;
          if (typeof key3 === "string") {
            if (!pattern6.test(key3)) {
              const err17 = { instancePath: instancePath + "/flags", schemaPath: "#/properties/flags/propertyNames/pattern", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9_]{0,62}$" }, message: 'must match pattern "^[a-z][a-z0-9_]{0,62}$"', propertyName: key3 };
              if (vErrors === null) {
                vErrors = [err17];
              } else {
                vErrors.push(err17);
              }
              errors++;
            }
          }
          var valid7 = _errs17 === errors;
          if (!valid7) {
            const err18 = { instancePath: instancePath + "/flags", schemaPath: "#/properties/flags/propertyNames", keyword: "propertyNames", params: { propertyName: key3 }, message: "property name must be valid" };
            if (vErrors === null) {
              vErrors = [err18];
            } else {
              vErrors.push(err18);
            }
            errors++;
          }
        }
        for (const key4 in data5) {
          if (!validate23(data5[key4], { instancePath: instancePath + "/flags/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), parentData: data5, parentDataProperty: key4, rootData, dynamicAnchors })) {
            vErrors = vErrors === null ? validate23.errors : vErrors.concat(validate23.errors);
            errors = vErrors.length;
          }
        }
      } else {
        const err19 = { instancePath: instancePath + "/flags", schemaPath: "#/properties/flags/type", keyword: "type", params: { type: "object" }, message: "must be object" };
        if (vErrors === null) {
          vErrors = [err19];
        } else {
          vErrors.push(err19);
        }
        errors++;
      }
    }
  } else {
    const err20 = { instancePath, schemaPath: "#/type", keyword: "type", params: { type: "object" }, message: "must be object" };
    if (vErrors === null) {
      vErrors = [err20];
    } else {
      vErrors.push(err20);
    }
    errors++;
  }
  validate20.errors = vErrors;
  return errors === 0;
}
validate20.evaluated = { "props": true, "dynamicProps": false, "dynamicItems": false };

// src/flags/engine.ts
var ENGINE_REPOSITORY = "plu-nz/lib.switch";

// src/flags/toggle-workflow.ts
var TOGGLE_MARKER = "# switch:generated toggle-workflow";
var TOGGLE_WORKFLOW_PATH = ".github/workflows/toggle.yml";
var NO_FLAGS_OPTION = "(no flags)";
var REF_RE = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
var TOGGLE_REF_RE = /instance-toggle\.yml@(\S+)/;
function isGeneratedToggle(text) {
  return text === TOGGLE_MARKER || text.startsWith(`${TOGGLE_MARKER}
`);
}
function toggleRefOf(text) {
  const ref = TOGGLE_REF_RE.exec(text)?.[1];
  return ref !== void 0 && REF_RE.test(ref) ? ref : void 0;
}
function flagTargets(files) {
  return files.flatMap((f) => Object.keys(f.flags).map((flag) => `${f.project}/${flag}`));
}
function options(values) {
  return values.map((v) => `          - ${v.startsWith("(") ? `'${v}'` : v}
`).join("");
}
function unique(values) {
  return [...new Set(values)];
}
function renderToggleWorkflow(input) {
  if (!REF_RE.test(input.ref)) throw new Error(`invalid release tag "${input.ref}"`);
  const flags = unique(input.flags).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const reusable = (file) => `${ENGINE_REPOSITORY}/.github/workflows/${file}@${input.ref}`;
  return `${TOGGLE_MARKER}
# Written by Switch: the flag and environment lists below are rewritten when flags change, by
# \`switch workflows toggle --write\` and by the panel. Remove the first line to take this file over;
# Switch then leaves it alone.
name: Toggle flag
on:
  workflow_dispatch:
    inputs:
      flag:
        description: Flag (project/flag)
        type: choice
        options:
${options(flags.length > 0 ? flags : [NO_FLAGS_OPTION])}        required: true
      environment:
        description: Environment
        type: choice
        options:
${options(unique(input.environments))}        required: true
      enabled:
        description: Set the flag on or off, or leave it unchanged
        type: choice
        options: [unchanged, 'true', 'false']
        default: unchanged
        required: true
      rollout:
        description: Rollout percentage, 0 to 100. Leave empty to keep the current rollout.
        type: number
        required: false
permissions:
  contents: read
jobs:
  toggle:
    permissions:
      contents: write
    uses: ${reusable("instance-toggle.yml")}
    with:
      target: \${{ inputs.flag }}
      environment: \${{ inputs.environment }}
      enabled: \${{ inputs.enabled }}
      rollout: \${{ format('{0}', inputs.rollout) }}
  publish:
    needs: toggle
    permissions:
      contents: write
    uses: ${reusable("instance-publish.yml")}
    with:
      ref: \${{ needs.toggle.outputs.sha }}
  deploy:
    needs: [toggle, publish]
    permissions:
      contents: read
    uses: ${reusable("instance-deploy.yml")}
    with:
      ref: \${{ needs.toggle.outputs.sha }}
    secrets:
      CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
`;
}
function toggleStatus(existing, input, fallbackRef) {
  if (existing !== void 0 && !isGeneratedToggle(existing)) {
    return { status: "custom", text: existing };
  }
  const ref = (existing === void 0 ? void 0 : toggleRefOf(existing)) ?? fallbackRef;
  const text = renderToggleWorkflow({ ...input, ref });
  if (existing === void 0) return { status: "missing", text };
  return { status: text === existing ? "current" : "stale", text };
}

// src/flags/standalone.ts
var validator = validate;
function parseFlagsText(text) {
  return parseFlagsTextWith(validator, text);
}
var checkFile = (file) => checkFileWith(parseFlagsText, file);
var setFlag = (text, opts) => setFlagWith(checkFile, text, opts);
var createFlag = (text, opts) => createFlagWith(checkFile, text, opts);
var describeFlag = (text, opts) => describeFlagWith(checkFile, text, opts);
var setLifecycle = (text, opts) => setLifecycleWith(checkFile, text, opts);
var deleteFlag = (text, opts) => deleteFlagWith(checkFile, text, opts);
var newProjectFile = (project, environments) => renderProjectFile(checkFile, project, environments);
var replayFile = (input) => replayWith(checkFile, input);

// src/server/panel/github.ts
var GITHUB_API = "https://api.github.com";
var GITHUB_WEB = "https://github.com";
var GithubError = class extends Error {
  constructor(status, detail) {
    super(`GitHub ${status}`);
    this.status = status;
    this.detail = detail;
  }
  status;
  detail;
};
function failureOf(error) {
  switch (error.status) {
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 422:
      return "invalid";
    default:
      return "upstream";
  }
}
function isProtectionRejection(error) {
  if (![403, 409, 422].includes(error.status)) return false;
  if (/does not match/i.test(error.detail)) return false;
  return /protected branch|repository rule|must be made through a pull request|required status check|required review|signed commits/i.test(
    error.detail
  );
}
function createGithub(fetchImpl, token, api = GITHUB_API) {
  return {
    async json(method, path, body) {
      const headers = {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "plunz-switch"
      };
      const init = { method, headers };
      if (body !== void 0) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(body);
      }
      let res;
      try {
        res = await fetchImpl(api + path, init);
      } catch {
        throw new GithubError(502, "network");
      }
      if (res.status === 204) return void 0;
      const text = await res.text();
      let parsed2;
      try {
        parsed2 = text === "" ? void 0 : JSON.parse(text);
      } catch {
        parsed2 = void 0;
      }
      if (!res.ok) {
        const message = typeof parsed2 === "object" && parsed2 !== null && "message" in parsed2 ? String(parsed2.message) : "";
        throw new GithubError(res.status, message);
      }
      return parsed2;
    }
  };
}
function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}
function decodeBase64Utf8(content) {
  const binary = atob(content.replace(/\s/g, ""));
  const bytes2 = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes2[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes2);
}
function encodeBase64Utf8(text) {
  let binary = "";
  for (const b of new TextEncoder().encode(text)) binary += String.fromCharCode(b);
  return btoa(binary);
}
function repoApi(gh, repository) {
  const base = `/repos/${repository}`;
  return {
    async repo() {
      const r = await gh.json("GET", base);
      return { permissions: { push: r.permissions?.push === true } };
    },
    async head(branch) {
      const r = await gh.json("GET", `${base}/git/ref/heads/${encodePath(branch)}`);
      return r.object.sha;
    },
    async list(dir, ref) {
      try {
        const r = await gh.json(
          "GET",
          `${base}/contents/${encodePath(dir)}?ref=${encodeURIComponent(ref)}`
        );
        return Array.isArray(r) ? r.filter((e) => e.type === "file").map((e) => ({ name: e.name, sha: e.sha })) : [];
      } catch (error) {
        if (error instanceof GithubError && error.status === 404) return [];
        throw error;
      }
    },
    async read(path, ref) {
      try {
        const r = await gh.json(
          "GET",
          `${base}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`
        );
        if (r.encoding !== "base64" || typeof r.content !== "string") throw new GithubError(502, "unreadable file");
        return { sha: r.sha, text: decodeBase64Utf8(r.content) };
      } catch (error) {
        if (error instanceof GithubError && error.status === 404) return void 0;
        throw error;
      }
    },
    async put({ path, branch, message, text, sha }) {
      const r = await gh.json(
        "PUT",
        `${base}/contents/${encodePath(path)}`,
        { message, content: encodeBase64Utf8(text), branch, ...sha === void 0 ? {} : { sha } }
      );
      return { sha: r.content.sha, commit: { sha: r.commit.sha, url: r.commit.html_url } };
    },
    async createBranch(branch, fromSha) {
      await gh.json("POST", `${base}/git/refs`, { ref: `refs/heads/${branch}`, sha: fromSha });
    },
    async openPullRequest(args) {
      const r = await gh.json("POST", `${base}/pulls`, args);
      return { number: r.number, url: r.html_url };
    },
    async label(number, label) {
      try {
        await gh.json("POST", `${base}/labels`, { name: label, color: "1d76db", description: "Opened by the Switch panel" });
      } catch (error) {
        if (!(error instanceof GithubError)) throw error;
      }
      await gh.json("POST", `${base}/issues/${number}/labels`, { labels: [label] });
    },
    async openPullRequestsWithLabel(label) {
      const r = await gh.json("GET", `${base}/pulls?state=open&per_page=100`);
      return r.filter((i) => (i.labels ?? []).some((l) => l.name === label)).slice(0, 50).map((i) => ({
        number: i.number,
        title: i.title,
        url: i.html_url,
        author: i.user?.login ?? "",
        createdAt: i.created_at,
        sha: i.head.sha
      }));
    },
    async pull(number) {
      const r = await gh.json("GET", `${base}/pulls/${number}`);
      return {
        number: r.number,
        title: r.title,
        url: r.html_url,
        state: r.state,
        merged: r.merged === true,
        mergeable: r.mergeable ?? null,
        labels: (r.labels ?? []).map((l) => l.name),
        base: r.base.ref,
        head: { ref: r.head.ref, sha: r.head.sha, repository: r.head.repo?.full_name ?? "" }
      };
    },
    async pullFiles(number) {
      const r = await gh.json("GET", `${base}/pulls/${number}/files?per_page=100`);
      return r.map((f) => ({ path: f.filename, status: f.status }));
    },
    async mergePull(number, { sha, method, title }) {
      const r = await gh.json("PUT", `${base}/pulls/${number}/merge`, {
        sha,
        merge_method: method,
        ...method === "rebase" ? {} : { commit_title: title }
      });
      return { sha: r.sha };
    },
    async closePull(number) {
      await gh.json("PATCH", `${base}/pulls/${number}`, { state: "closed" });
    },
    async mergeBase(baseRef, headRef) {
      const r = await gh.json(
        "GET",
        `${base}/compare/${encodeURIComponent(baseRef)}...${encodeURIComponent(headRef)}?per_page=1`
      );
      return r.merge_base_commit.sha;
    },
    async rewriteBranch({ branch, onto, message, files }) {
      const parent = await gh.json("GET", `${base}/git/commits/${onto}`);
      const tree = [];
      for (const f of files) {
        const blob = await gh.json("POST", `${base}/git/blobs`, { content: f.text, encoding: "utf-8" });
        tree.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
      }
      const made = await gh.json("POST", `${base}/git/trees`, { base_tree: parent.tree.sha, tree });
      const commit = await gh.json("POST", `${base}/git/commits`, { message, tree: made.sha, parents: [onto] });
      await gh.json("PATCH", `${base}/git/refs/heads/${encodePath(branch)}`, { sha: commit.sha, force: true });
      return commit.sha;
    },
    async commitFiles({ branch, onto, message, files }) {
      const parent = await gh.json("GET", `${base}/git/commits/${onto}`);
      const entries = [];
      for (const f of files) {
        const blob = await gh.json("POST", `${base}/git/blobs`, { content: f.text, encoding: "utf-8" });
        entries.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
      }
      const made = await gh.json("POST", `${base}/git/trees`, { base_tree: parent.tree.sha, tree: entries });
      const commit = await gh.json("POST", `${base}/git/commits`, {
        message,
        tree: made.sha,
        parents: [onto]
      });
      try {
        await gh.json("PATCH", `${base}/git/refs/heads/${encodePath(branch)}`, { sha: commit.sha, force: false });
      } catch (error) {
        if (error instanceof GithubError && error.status === 422 && /fast.forward/i.test(error.detail)) {
          throw new GithubError(409, "the branch moved");
        }
        throw error;
      }
      return {
        commit: { sha: commit.sha, url: commit.html_url ?? `${GITHUB_WEB}/${repository}/commit/${commit.sha}` },
        blobs: Object.fromEntries(entries.map((e) => [e.path, e.sha]))
      };
    },
    async deleteBranch(branch) {
      await gh.json("DELETE", `${base}/git/refs/heads/${encodePath(branch)}`);
    },
    async deployRuns(workflow, sha) {
      const r = await gh.json("GET", `${base}/actions/workflows/${encodeURIComponent(workflow)}/runs?head_sha=${encodeURIComponent(sha)}&per_page=5`);
      return r.workflow_runs.map((x) => ({
        id: x.id,
        status: x.status,
        conclusion: x.conclusion,
        url: x.html_url,
        createdAt: x.created_at
      }));
    }
  };
}

// src/server/panel/failure.ts
var PanelFailure = class extends Error {
  constructor(code, problems, fallback) {
    super(code);
    this.code = code;
    this.problems = problems;
    this.fallback = fallback;
  }
  code;
  problems;
  fallback;
};

// src/server/panel/toggle.ts
async function flagsAt(api, ref, overrides) {
  const paths = new Set(overrides.keys());
  for (const f of await api.list(FLAGS_DIR, ref)) if (f.name.endsWith(".yaml")) paths.add(`${FLAGS_DIR}/${f.name}`);
  const parsed2 = [];
  for (const path of [...paths].sort()) {
    const text = overrides.get(path) ?? (await api.read(path, ref))?.text;
    if (text === void 0) continue;
    const checked = checkFile({ name: path.slice(FLAGS_DIR.length + 1), text });
    if (!checked.data) return void 0;
    parsed2.push(checked.data);
  }
  return flagTargets(parsed2);
}
async function toggleWorkflowWrite(api, instance, ref, overrides) {
  const existing = await api.read(TOGGLE_WORKFLOW_PATH, ref);
  if (!existing || !isGeneratedToggle(existing.text) || toggleRefOf(existing.text) === void 0) return void 0;
  const flags = await flagsAt(api, ref, overrides);
  if (!flags) return void 0;
  const next = toggleStatus(existing.text, { flags, environments: Object.keys(instance.environments) }, "v0.0.0");
  return next.status === "stale" ? { path: TOGGLE_WORKFLOW_PATH, text: next.text } : void 0;
}

// src/server/panel/changes.ts
var BLOB_SHA_RE = /^[0-9a-f]{40}$/;
function isRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function bad(problem) {
  throw new PanelFailure("bad_request", [problem]);
}
function onlyKeys(body, allowed) {
  for (const key of Object.keys(body)) if (!allowed.includes(key)) bad(`unknown field "${key}"`);
}
function str(body, key, re) {
  const value = body[key];
  if (typeof value !== "string" || re && !re.test(value)) return bad(`invalid ${key}`);
  return value;
}
function rolloutOf(value) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 100) {
    return bad("rollout must be an integer from 0 to 100");
  }
  return value;
}
function variantOf(value) {
  if (typeof value !== "string" || !VARIANT_RE.test(value)) return bad("invalid variant name");
  return value;
}
function splitOf(value) {
  if (!isRecord2(value) || Object.keys(value).length === 0 || Object.keys(value).length > MAX_VARIANTS) return bad("split must be an object of weights");
  const split = {};
  for (const [name, weight] of Object.entries(value)) {
    variantOf(name);
    if (typeof weight !== "number" || !Number.isInteger(weight) || weight < 0 || weight > 100) return bad("split weights must be integers from 0 to 100");
    split[name] = weight;
  }
  return split;
}
function targetsOf(value) {
  if (!isRecord2(value) || Object.keys(value).length > MAX_VARIANTS) return bad("targets must be an object of lists");
  const targets = {};
  for (const [name, list] of Object.entries(value)) {
    variantOf(name);
    if (!Array.isArray(list) || list.length > 500 || list.some((k) => typeof k !== "string" || k.length > 129)) {
      return bad("targets hold lists of up to 500 keys or @segment references");
    }
    targets[name] = list;
  }
  return targets;
}
function variantsOf(value) {
  if (!isRecord2(value) || Object.keys(value).length > MAX_VARIANTS) return bad("variants must be an object of strings or numbers");
  const variants = {};
  for (const [name, v] of Object.entries(value)) {
    variantOf(name);
    const stringOk = typeof v === "string" && v.length <= MAX_STRING_VARIANT_LENGTH;
    if (!stringOk && !(typeof v === "number" && Number.isFinite(v))) return bad("variant values must be strings or finite numbers");
    variants[name] = v;
  }
  return variants;
}
function lifetimeOf(value, nullable) {
  if (value === null && nullable) return null;
  if (value !== "temporary" && value !== "permanent") return bad('lifetime must be "temporary" or "permanent"');
  return value;
}
function expiresOf(value, nullable) {
  if (value === null && nullable) return null;
  if (typeof value !== "string" || !EXPIRES_RE.test(value)) return bad("expires must be a date written YYYY-MM-DD");
  return value;
}
function parseChange(body) {
  if (!isRecord2(body)) return bad("body must be a JSON object");
  const project = str(body, "project", PROJECT_RE);
  const route = body["route"];
  const pullRequestOnly = () => {
    if (route === void 0) return void 0;
    if (route !== "pull_request") return bad("invalid route");
    return route;
  };
  switch (body["type"]) {
    case "create_project":
      onlyKeys(body, ["type", "project"]);
      return { type: "create_project", project };
    case "set": {
      onlyKeys(body, ["type", "project", "sha", "environment", "flag", "enabled", "rollout", "serve", "split", "targets", "route"]);
      const change = {
        type: "set",
        project,
        sha: str(body, "sha", BLOB_SHA_RE),
        environment: str(body, "environment", ENVIRONMENT_RE),
        flag: str(body, "flag", FLAG_RE)
      };
      if (body["enabled"] !== void 0) {
        if (typeof body["enabled"] !== "boolean") bad("enabled must be a boolean");
        change.enabled = body["enabled"];
      }
      if (body["rollout"] !== void 0) change.rollout = rolloutOf(body["rollout"]);
      if (body["serve"] !== void 0) change.serve = variantOf(body["serve"]);
      if (body["split"] !== void 0) change.split = splitOf(body["split"]);
      if (body["targets"] !== void 0) change.targets = targetsOf(body["targets"]);
      if (change.serve !== void 0 && change.split !== void 0) bad("a change sets serve or split, not both");
      if (change.rollout !== void 0 && (change.serve !== void 0 || change.split !== void 0 || change.targets !== void 0)) {
        bad("rollout applies to boolean flags; serve, split and targets to multivariate ones");
      }
      if (change.enabled === void 0 && change.rollout === void 0 && change.serve === void 0 && change.split === void 0 && change.targets === void 0) {
        bad("set needs enabled, rollout, serve, split or targets");
      }
      if (route !== void 0) {
        if (route !== "pull_request" && route !== "emergency_off") bad("invalid route");
        change.route = route;
      }
      return change;
    }
    case "create_flag": {
      onlyKeys(body, ["type", "project", "sha", "flag", "description", "lifetime", "expires", "flagType", "variants", "off", "states", "route"]);
      const change = {
        type: "create_flag",
        project,
        sha: str(body, "sha", BLOB_SHA_RE),
        flag: str(body, "flag", FLAG_RE),
        description: str(body, "description")
      };
      const route2 = pullRequestOnly();
      if (route2) change.route = route2;
      if (body["lifetime"] !== void 0) change.lifetime = lifetimeOf(body["lifetime"], false);
      if (body["expires"] !== void 0) change.expires = expiresOf(body["expires"], false);
      if (body["flagType"] !== void 0) {
        if (body["flagType"] !== "string" && body["flagType"] !== "number") bad('flagType must be "string" or "number"');
        change.flagType = body["flagType"];
        change.variants = variantsOf(body["variants"]);
        change.off = variantOf(body["off"]);
      } else if (body["variants"] !== void 0 || body["off"] !== void 0) {
        bad("variants and off need a flagType");
      }
      const states = body["states"];
      if (states !== void 0) {
        if (!isRecord2(states)) return bad("states must be an object");
        change.states = {};
        for (const [env, s] of Object.entries(states)) {
          if (!ENVIRONMENT_RE.test(env) || !isRecord2(s)) return bad(`invalid state for "${env}"`);
          onlyKeys(s, ["enabled", "rollout", "serve"]);
          if (typeof s["enabled"] !== "boolean") return bad(`invalid state for "${env}"`);
          change.states[env] = s["rollout"] === void 0 ? { enabled: s["enabled"] } : { enabled: s["enabled"], rollout: rolloutOf(s["rollout"]) };
          if (s["serve"] !== void 0) change.states[env].serve = variantOf(s["serve"]);
        }
      }
      return change;
    }
    case "describe_flag": {
      onlyKeys(body, ["type", "project", "sha", "flag", "description", "lifetime", "expires", "route"]);
      const change = {
        type: "describe_flag",
        project,
        sha: str(body, "sha", BLOB_SHA_RE),
        flag: str(body, "flag", FLAG_RE),
        description: str(body, "description")
      };
      const route2 = pullRequestOnly();
      if (route2) change.route = route2;
      if (body["lifetime"] !== void 0) change.lifetime = lifetimeOf(body["lifetime"], true);
      if (body["expires"] !== void 0) change.expires = expiresOf(body["expires"], true);
      return change;
    }
    case "delete_flag": {
      onlyKeys(body, ["type", "project", "sha", "flag", "route"]);
      const change = {
        type: "delete_flag",
        project,
        sha: str(body, "sha", BLOB_SHA_RE),
        flag: str(body, "flag", FLAG_RE)
      };
      const route2 = pullRequestOnly();
      if (route2) change.route = route2;
      return change;
    }
    default:
      return bad("unknown change type");
  }
}
function githubFailure(error) {
  if (error instanceof PanelFailure) return error;
  if (error instanceof GithubError) {
    if (isProtectionRejection(error)) return new PanelFailure("branch_protected", void 0, "pull_request");
    const code = failureOf(error);
    return new PanelFailure(code === "invalid" ? "invalid" : code, code === "invalid" && error.detail ? [error.detail] : void 0);
  }
  return new PanelFailure("internal");
}
function stamp(ms) {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(".", "");
}
var toProblems = (error) => {
  if (error instanceof CompileError) throw new PanelFailure("invalid", error.problems);
  throw error;
};
async function applyChange(ctx, change) {
  const { api, instance } = ctx;
  const path = `${FLAGS_DIR}/${change.project}.yaml`;
  const name = `${change.project}.yaml`;
  try {
    if (!(await api.repo()).permissions.push) throw new PanelFailure("forbidden");
    const mainSha = await api.head(MAIN_BRANCH);
    const policy = (env) => instance.environments[env]?.change ?? "pull_request";
    let text;
    let message;
    let route;
    let fileSha;
    if (change.type === "create_project") {
      if (await api.read(path, mainSha)) throw new PanelFailure("conflict");
      try {
        text = newProjectFile(change.project, Object.keys(instance.environments));
      } catch (error) {
        return toProblems(error);
      }
      message = `flags: create project ${change.project}`;
      route = "pull_request";
    } else {
      const file = await api.read(path, mainSha);
      if (!file) throw new PanelFailure("not_found");
      if (file.sha !== change.sha) throw new PanelFailure("conflict");
      fileSha = file.sha;
      const checked = checkFile({ name, text: file.text });
      if (!checked.data) throw new PanelFailure("invalid", checked.problems);
      const data = checked.data;
      const anyPullRequest = data.environments.some((e) => policy(e) === "pull_request");
      const forced = change.route === "pull_request";
      try {
        switch (change.type) {
          case "set": {
            if (!data.environments.includes(change.environment)) {
              throw new PanelFailure("invalid", [`unknown environment "${change.environment}"`]);
            }
            text = setFlag(file.text, {
              name,
              project: change.project,
              env: change.environment,
              flag: change.flag,
              enabled: change.enabled,
              rollout: change.rollout,
              serve: change.serve,
              split: change.split,
              targets: change.targets
            });
            const summary = (change.enabled === void 0 ? "" : ` enabled=${change.enabled}`) + (change.rollout === void 0 ? "" : ` rollout=${change.rollout}`) + (change.serve === void 0 ? "" : ` serve=${change.serve}`) + (change.split === void 0 ? "" : ` split=${Object.entries(change.split).map(([n, w]) => `${n}:${w}`).join(",")}`) + (change.targets === void 0 ? "" : ` targets=${Object.values(change.targets).reduce((n, l) => n + l.length, 0)}`);
            message = `flags: set ${change.project}/${change.environment}/${change.flag}${summary}`;
            if (change.route === "emergency_off") {
              const onlyOff = change.enabled === false && change.rollout === void 0 && change.serve === void 0 && change.split === void 0 && change.targets === void 0;
              if (!instance.environments[change.environment]?.emergency_off || !onlyOff) {
                throw new PanelFailure("invalid", [
                  "emergency_off is not enabled for this environment, or the change is not a plain turn-off"
                ]);
              }
              route = "direct";
            } else {
              route = forced ? "pull_request" : policy(change.environment);
            }
            break;
          }
          case "create_flag":
            text = createFlag(file.text, {
              name,
              project: change.project,
              flag: change.flag,
              description: change.description,
              lifetime: change.lifetime,
              expires: change.expires,
              type: change.flagType,
              variants: change.variants,
              off: change.off,
              states: change.states
            });
            message = `flags: create ${change.project}/${change.flag}`;
            route = forced || anyPullRequest ? "pull_request" : "direct";
            break;
          case "describe_flag":
            text = describeFlag(file.text, {
              name,
              project: change.project,
              flag: change.flag,
              description: change.description
            });
            if (change.lifetime !== void 0 || change.expires !== void 0) {
              text = setLifecycle(text, {
                name,
                project: change.project,
                flag: change.flag,
                lifetime: change.lifetime,
                expires: change.expires
              });
            }
            message = `flags: describe ${change.project}/${change.flag}`;
            route = forced || anyPullRequest ? "pull_request" : "direct";
            break;
          case "delete_flag": {
            const flag = data.flags[change.flag];
            if (!flag) throw new PanelFailure("invalid", [`unknown flag "${change.flag}"`]);
            const on = data.environments.filter((e) => flag[e]?.enabled === true);
            if (on.length > 0) {
              throw new PanelFailure("invalid", [`flag "${change.flag}" is on in ${on.join(", ")}; turn it off everywhere first`]);
            }
            text = deleteFlag(file.text, { name, project: change.project, flag: change.flag });
            message = `flags: delete ${change.project}/${change.flag}`;
            route = forced || anyPullRequest ? "pull_request" : "direct";
            break;
          }
        }
      } catch (error) {
        return toProblems(error);
      }
      if (text === file.text) throw new PanelFailure("invalid", ["no change: the file already has this content"]);
    }
    let workflow;
    const note = {};
    if (change.type === "create_project" || change.type === "create_flag" || change.type === "delete_flag") {
      try {
        workflow = await toggleWorkflowWrite(api, instance, mainSha, /* @__PURE__ */ new Map([[path, text]]));
      } catch {
        note.warning = "toggle_workflow";
      }
    }
    const commit = async (branch2) => {
      if (workflow) {
        try {
          const done2 = await api.commitFiles({ branch: branch2, onto: mainSha, message, files: [{ path, text }, workflow] });
          return { sha: done2.blobs[path], commit: done2.commit };
        } catch (error) {
          if (!(error instanceof GithubError) || ![403, 404, 422].includes(error.status) || isProtectionRejection(error)) throw error;
          note.warning = "toggle_workflow";
        }
      }
      const done = await api.put({ path, branch: branch2, message, text, sha: fileSha });
      return { sha: done.sha, commit: done.commit };
    };
    if (route === "direct") {
      try {
        const done = await commit(MAIN_BRANCH);
        return { route, file: path, sha: done.sha, commit: done.commit, ...note };
      } catch (error) {
        throw githubFailure(error);
      }
    }
    const branch = `switch/${ctx.login}/${stamp(ctx.now())}`;
    await api.createBranch(branch, mainSha);
    const put = await commit(branch);
    const pr = await api.openPullRequest({
      title: message,
      body: `Opened from the Switch panel by @${ctx.login.replace(/[^A-Za-z0-9-]/g, "")}.`,
      head: branch,
      base: MAIN_BRANCH
    });
    try {
      await api.label(pr.number, PR_LABEL);
    } catch {
    }
    return { route, file: path, sha: put.sha, commit: put.commit, pullRequest: { ...pr, branch }, ...note };
  } catch (error) {
    throw githubFailure(error);
  }
}

// src/server/panel/cookies.ts
function readCookie(header, name) {
  if (!header) return void 0;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return void 0;
}
function serializeCookie(name, value, o) {
  const parts = [`${name}=${value}`, `Path=${o.path}`, "Secure", "HttpOnly", `SameSite=${o.sameSite}`];
  if (o.maxAge !== void 0) parts.push(`Max-Age=${o.maxAge}`);
  return parts.join("; ");
}
function clearCookie(name, o) {
  return serializeCookie(name, "", { ...o, maxAge: 0 });
}

// src/server/panel/crypto.ts
var encoder3 = new TextEncoder();
var decoder = new TextDecoder();
function toBase64Url(bytes2) {
  let binary = "";
  for (const b of bytes2) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(text) {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return void 0;
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - text.length % 4) % 4);
  try {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return void 0;
  }
}
function randomToken(bytes2) {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes2)));
}
async function pkceChallenge(verifier) {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder3.encode(verifier))));
}
async function importSessionKey(secret) {
  const raw2 = secret === void 0 ? void 0 : fromBase64Url(secret.trim());
  if (raw2?.length !== 32) return void 0;
  return crypto.subtle.importKey("raw", raw2, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
async function seal(key, purpose, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = encoder3.encode(JSON.stringify(value));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: encoder3.encode(purpose) }, key, data)
  );
  const out = new Uint8Array(iv.length + encrypted.length);
  out.set(iv);
  out.set(encrypted, iv.length);
  return toBase64Url(out);
}
async function open(key, purpose, sealed) {
  const bytes2 = fromBase64Url(sealed);
  if (!bytes2 || bytes2.length < 12 + 16) return void 0;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes2.slice(0, 12), additionalData: encoder3.encode(purpose) },
      key,
      bytes2.slice(12)
    );
    return JSON.parse(decoder.decode(plain));
  } catch {
    return void 0;
  }
}

// src/server/panel/instance.ts
function isRecord3(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function parseInstance(value) {
  const fail2 = (what) => {
    throw new Error(`invalid instance data: ${what}`);
  };
  if (!isRecord3(value)) return fail2("not an object");
  if (value["schemaVersion"] !== INSTANCE_SCHEMA_VERSION) {
    return fail2(`unsupported schemaVersion; expected ${INSTANCE_SCHEMA_VERSION}`);
  }
  const repository = value["repository"];
  if (typeof repository !== "string" || !REPOSITORY_RE.test(repository)) return fail2("repository");
  const address = value["address"];
  let origin;
  try {
    origin = typeof address === "string" ? new URL(address).origin : void 0;
  } catch {
    origin = void 0;
  }
  if (typeof address !== "string" || origin !== address || !address.startsWith("https://")) return fail2("address");
  const environments = value["environments"];
  if (!isRecord3(environments)) return fail2("environments");
  const out = {};
  for (const [name, env] of Object.entries(environments)) {
    if (!ENVIRONMENT_RE.test(name) || !isRecord3(env)) return fail2(`environment "${name}"`);
    const change = env["change"];
    if (typeof change !== "string" || !CONFIG_CHANGE_MODES.includes(change) || typeof env["emergency_off"] !== "boolean") {
      return fail2(`environment "${name}"`);
    }
    out[name] = { change, emergency_off: env["emergency_off"] };
  }
  return { schemaVersion: INSTANCE_SCHEMA_VERSION, repository, address, environments: out };
}

// src/server/panel/session.ts
var REFRESH_MARGIN_MS = 6e4;
var DEFAULT_ACCESS_SECONDS = 8 * 3600;
var SESSION_COOKIE_OPTIONS = { path: PANEL_PREFIX, sameSite: "Strict" };
var OAUTH_COOKIE_OPTIONS = { path: PANEL_AUTH_PREFIX, sameSite: "Lax" };
var clearSessionCookie = () => clearCookie(SESSION_COOKIE, SESSION_COOKIE_OPTIONS);
var clearOAuthCookie = () => clearCookie(OAUTH_COOKIE, OAUTH_COOKIE_OPTIONS);
function isRecord4(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
async function sealSession(key, session) {
  const value = await seal(key, SESSION_COOKIE, session);
  return serializeCookie(SESSION_COOKIE, value, SESSION_COOKIE_OPTIONS);
}
async function openSession(key, cookie) {
  const v = await open(key, SESSION_COOKIE, cookie);
  if (!isRecord4(v) || typeof v["login"] !== "string" || typeof v["avatarUrl"] !== "string" || typeof v["accessToken"] !== "string" || typeof v["accessExpires"] !== "number" || typeof v["refreshToken"] !== "string" || typeof v["refreshExpires"] !== "number") {
    return void 0;
  }
  return v;
}
async function sealOAuth(key, pending) {
  const value = await seal(key, OAUTH_COOKIE, pending);
  return serializeCookie(OAUTH_COOKIE, value, { ...OAUTH_COOKIE_OPTIONS, maxAge: OAUTH_COOKIE_MAX_AGE_SECONDS });
}
async function openOAuth(key, cookie, now) {
  const v = await open(key, OAUTH_COOKIE, cookie);
  if (!isRecord4(v) || typeof v["state"] !== "string" || typeof v["verifier"] !== "string" || typeof v["expires"] !== "number") {
    return void 0;
  }
  return v["expires"] > now ? v : void 0;
}
async function tokenRequest(fetchImpl, web, body, now) {
  let res;
  try {
    res = await fetchImpl(`${web}/login/oauth/access_token`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "plunz-switch" },
      body: JSON.stringify(body)
    });
  } catch {
    return void 0;
  }
  if (!res.ok) return void 0;
  let v;
  try {
    v = await res.json();
  } catch {
    return void 0;
  }
  if (!isRecord4(v) || typeof v["access_token"] !== "string" || v["error"] !== void 0) return void 0;
  const seconds2 = (x, fallback) => typeof x === "number" && x > 0 ? x : fallback;
  return {
    accessToken: v["access_token"],
    accessExpires: now + seconds2(v["expires_in"], DEFAULT_ACCESS_SECONDS) * 1e3,
    refreshToken: typeof v["refresh_token"] === "string" ? v["refresh_token"] : "",
    refreshExpires: typeof v["refresh_token"] === "string" ? now + seconds2(v["refresh_token_expires_in"], 180 * 86400) * 1e3 : 0
  };
}
async function exchangeCode(fetchImpl, app, args, now, endpoints = {}) {
  const web = endpoints.web ?? GITHUB_WEB;
  const api = endpoints.api ?? GITHUB_API;
  const tokens = await tokenRequest(
    fetchImpl,
    web,
    {
      client_id: app.clientId,
      client_secret: app.clientSecret,
      code: args.code,
      redirect_uri: args.redirectUri,
      code_verifier: args.verifier
    },
    now
  );
  if (!tokens) return void 0;
  let res;
  try {
    res = await fetchImpl(`${api}/user`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokens.accessToken}`,
        "User-Agent": "plunz-switch"
      }
    });
  } catch {
    return void 0;
  }
  if (!res.ok) return void 0;
  const user = await res.json().catch(() => void 0);
  if (!isRecord4(user) || typeof user["login"] !== "string" || !/^[A-Za-z0-9-]{1,39}$/.test(user["login"])) return void 0;
  return { ...tokens, login: user["login"], avatarUrl: typeof user["avatar_url"] === "string" ? user["avatar_url"] : "" };
}
async function ensureFresh(fetchImpl, app, session, now, web = GITHUB_WEB) {
  if (now < session.accessExpires - REFRESH_MARGIN_MS) return { session, changed: false };
  if (session.refreshToken === "" || now >= session.refreshExpires) return void 0;
  const tokens = await tokenRequest(
    fetchImpl,
    web,
    {
      client_id: app.clientId,
      client_secret: app.clientSecret,
      grant_type: "refresh_token",
      refresh_token: session.refreshToken
    },
    now
  );
  return tokens ? { session: { ...session, ...tokens }, changed: true } : void 0;
}
async function revokeToken(fetchImpl, app, token, api = GITHUB_API) {
  try {
    await fetchImpl(`${api}/applications/${encodeURIComponent(app.clientId)}/token`, {
      method: "DELETE",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Basic ${btoa(`${app.clientId}:${app.clientSecret}`)}`,
        "Content-Type": "application/json",
        "User-Agent": "plunz-switch"
      },
      body: JSON.stringify({ access_token: token })
    });
  } catch {
  }
}

// src/server/panel/pulls.ts
var FILE_RE = /^flags\/([^/]+\.yaml)$/;
var BRANCH_PREFIX = "switch/";
var METHODS2 = ["squash", "merge", "rebase"];
function replayFailure(error) {
  if (error instanceof ReplayConflict) throw new PanelFailure("conflict", [error.reason]);
  if (error instanceof CompileError) throw new PanelFailure("invalid", error.problems);
  throw error;
}
async function loadPull(ctx, number, expectedSha) {
  const { api, instance } = ctx;
  if (!(await api.repo()).permissions.push) throw new PanelFailure("forbidden");
  const pull = await api.pull(number);
  if (pull.state !== "open" || pull.merged) throw new PanelFailure("conflict");
  const refuse = (problem) => {
    throw new PanelFailure("invalid", [problem]);
  };
  if (!pull.labels.includes(PR_LABEL)) refuse("not a pull request opened by the Switch panel");
  if (pull.base !== MAIN_BRANCH) refuse(`the pull request does not target ${MAIN_BRANCH}`);
  if (pull.head.repository.toLowerCase() !== instance.repository.toLowerCase()) {
    refuse("the pull request comes from another repository");
  }
  if (!pull.head.ref.startsWith(BRANCH_PREFIX)) refuse(`the branch does not start with ${BRANCH_PREFIX}`);
  if (expectedSha !== void 0 && pull.head.sha !== expectedSha) throw new PanelFailure("conflict");
  const changed = await api.pullFiles(number);
  if (changed.length === 0 || changed.length >= 100) refuse("the pull request changes no files or too many");
  for (const f of changed) {
    if (!FILE_RE.test(f.path) && f.path !== TOGGLE_WORKFLOW_PATH || f.status === "removed") {
      refuse(`the pull request changes ${f.path}, which is not a flags file or the generated toggle workflow`);
    }
  }
  if (!changed.some((f) => FILE_RE.test(f.path))) refuse("the pull request changes no flags file");
  const mainSha = await api.head(MAIN_BRANCH);
  const mergeBase = await api.mergeBase(mainSha, pull.head.sha);
  const files = [];
  let workflow;
  for (const f of changed) {
    if (f.path === TOGGLE_WORKFLOW_PATH) {
      const [head2, current2] = await Promise.all([api.read(f.path, pull.head.sha), api.read(f.path, mainSha)]);
      if (!head2) refuse(`${f.path} cannot be read at the head of the pull request`);
      workflow = { head: head2.text, current: current2?.text };
      continue;
    }
    const name = FILE_RE.exec(f.path)[1];
    const [base, head, current] = await Promise.all([
      api.read(f.path, mergeBase),
      api.read(f.path, pull.head.sha),
      api.read(f.path, mainSha)
    ]);
    if (!head) refuse(`${f.path} cannot be read at the head of the pull request`);
    files.push({ path: f.path, name, base: base?.text, head: head.text, current: current?.text });
  }
  return { pull, mainSha, files, ...workflow ? { workflow } : {} };
}
async function validateHeads(ctx, loaded) {
  const problems = loaded.files.flatMap((f) => checkFile({ name: f.name, text: f.head }).problems);
  if (problems.length > 0) throw new PanelFailure("invalid", problems);
  const { workflow } = loaded;
  if (!workflow) return;
  if (workflow.current === void 0 || !isGeneratedToggle(workflow.current)) {
    throw new PanelFailure("invalid", [`${TOGGLE_WORKFLOW_PATH} is no longer generated on main: discard the pull request`]);
  }
  const flags = await flagsAt(ctx.api, loaded.pull.head.sha, /* @__PURE__ */ new Map());
  const expected = flags ? toggleStatus(workflow.head, { flags, environments: Object.keys(ctx.instance.environments) }, "v0.0.0") : void 0;
  if (!expected || !isGeneratedToggle(workflow.head) || expected.status !== "current") {
    throw new PanelFailure("invalid", [`${TOGGLE_WORKFLOW_PATH} in the pull request is not the generated file`]);
  }
}
async function previewPull(ctx, number) {
  try {
    const loaded = await loadPull(ctx, number);
    const environments = /* @__PURE__ */ new Set();
    const order2 = [];
    for (const f of loaded.files) {
      const head = checkFile({ name: f.name, text: f.head });
      if (!head.data) throw new PanelFailure("invalid", head.problems);
      if (f.base === void 0) continue;
      const base = checkFile({ name: f.name, text: f.base });
      if (!base.data) throw new PanelFailure("invalid", base.problems);
      let ops;
      try {
        ops = diffOps(base.data, head.data);
      } catch (error) {
        return replayFailure(error);
      }
      for (const env of affectedEnvironments(head.data, ops)) {
        if (!environments.has(env)) order2.push(env);
        environments.add(env);
      }
    }
    const { pull } = loaded;
    return {
      number: pull.number,
      title: pull.title,
      url: pull.url,
      sha: pull.head.sha,
      files: [...loaded.files.map((f) => f.path), ...loaded.workflow ? [TOGGLE_WORKFLOW_PATH] : []],
      environments: order2,
      mergeable: pull.mergeable
    };
  } catch (error) {
    throw githubFailure(error);
  }
}
async function updateBranch(ctx, loaded) {
  const writes = [];
  for (const f of loaded.files) {
    let result;
    try {
      result = replayFile({ name: f.name, base: f.base, head: f.head, current: f.current });
    } catch (error) {
      return replayFailure(error);
    }
    if (!result.applied) writes.push({ path: f.path, text: result.text });
  }
  if (writes.length === 0) {
    throw new PanelFailure("invalid", ["main already holds this change: discard the pull request"]);
  }
  const { pull, mainSha } = loaded;
  if (loaded.workflow) {
    const overrides = new Map(writes.map((w) => [w.path, w.text]));
    const workflow = await toggleWorkflowWrite(ctx.api, ctx.instance, mainSha, overrides);
    if (workflow) writes.push(workflow);
  }
  if (await ctx.api.head(pull.head.ref) !== pull.head.sha) throw new PanelFailure("conflict");
  return ctx.api.rewriteBranch({ branch: pull.head.ref, onto: mainSha, message: pull.title, files: writes });
}
async function updatePull(ctx, number, sha) {
  try {
    const loaded = await loadPull(ctx, number, sha);
    const head = await updateBranch(ctx, loaded);
    return { action: "updated", number, sha: head };
  } catch (error) {
    throw githubFailure(error);
  }
}
async function closePull(ctx, number, sha) {
  try {
    const { pull } = await loadPull(ctx, number, sha);
    await ctx.api.closePull(number);
    await dropBranch(ctx, pull.head.ref);
    return { action: "closed", number };
  } catch (error) {
    throw githubFailure(error);
  }
}
async function dropBranch(ctx, branch) {
  try {
    await ctx.api.deleteBranch(branch);
  } catch {
  }
}
async function settled(ctx, pull) {
  let now = pull;
  for (let i = 0; i < 4 && now.mergeable === null; i++) {
    await ctx.wait(1e3);
    now = await ctx.api.pull(pull.number);
  }
  if (now.mergeable === null) {
    throw new PanelFailure("invalid", ["GitHub is still checking whether this pull request can be merged; try again in a moment"]);
  }
  return now;
}
async function mergeWith(ctx, pull) {
  for (const [i, method] of METHODS2.entries()) {
    try {
      return (await ctx.api.mergePull(pull.number, { sha: pull.head.sha, method, title: pull.title })).sha;
    } catch (error) {
      if (!(error instanceof GithubError)) throw error;
      const d = error.detail;
      if (error.status === 405 && /not mergeable/i.test(d)) {
        throw new PanelFailure("invalid", ["GitHub cannot merge this pull request: it has conflicts or is not ready"]);
      }
      if (error.status === 405 && /not allowed on this repository|merge method/i.test(d) && i < METHODS2.length - 1) continue;
      if (error.status === 409 && /head branch was modified/i.test(d)) throw new PanelFailure("conflict");
      if (isProtectionRejection(error) || error.status === 405 && /review|status check|required|protect|rule|policy/i.test(d)) {
        throw new PanelFailure("branch_protected");
      }
      throw error;
    }
  }
  throw new PanelFailure("invalid", ["the repository allows no merge method"]);
}
async function mergePull(ctx, number, sha) {
  try {
    let loaded = await loadPull(ctx, number, sha);
    let pull = await settled(ctx, loaded.pull);
    let updated = false;
    if (pull.mergeable === false) {
      const head = await updateBranch(ctx, loaded);
      updated = true;
      loaded = await loadPull(ctx, number, head);
      pull = await settled(ctx, loaded.pull);
      if (pull.mergeable === false) throw new PanelFailure("invalid", ["the pull request still conflicts with main after the update"]);
    }
    await validateHeads(ctx, loaded);
    const merged = await mergeWith(ctx, pull);
    await dropBranch(ctx, pull.head.ref);
    return {
      action: "merged",
      number,
      commit: { sha: merged, url: `${ctx.web}/${ctx.instance.repository}/commit/${merged}` },
      ...updated ? { updated: true } : {}
    };
  } catch (error) {
    throw githubFailure(error);
  }
}

// src/server/panel/state.ts
var MAX_CONFLICT_LOOKUPS = 20;
async function loadState(api, instance, now = () => /* @__PURE__ */ new Date()) {
  const today = todayUtc(now());
  const [repo, head, open2] = await Promise.all([
    api.repo(),
    api.head(MAIN_BRANCH),
    api.openPullRequestsWithLabel(PR_LABEL)
  ]);
  const conflicts = await Promise.all(
    open2.map(
      (p, i) => i < MAX_CONFLICT_LOOKUPS ? api.pull(p.number).then((r) => r.mergeable === false, () => false) : Promise.resolve(false)
    )
  );
  const pullRequests = open2.map((p, i) => ({ ...p, conflicting: conflicts[i] === true }));
  const entries = (await api.list(FLAGS_DIR, head)).filter((e) => e.name.endsWith(".yaml"));
  const files = await Promise.all(entries.map(async (e) => ({ name: e.name, file: await api.read(`${FLAGS_DIR}/${e.name}`, head) })));
  const projects = {};
  const invalid = [];
  for (const { name, file } of files) {
    if (!file) continue;
    const checked = checkFile({ name, text: file.text });
    if (!checked.data) {
      invalid.push({ file: `${FLAGS_DIR}/${name}`, problems: checked.problems });
      continue;
    }
    const data = checked.data;
    const flags = {};
    for (const [flag, body] of Object.entries(data.flags)) {
      const states = {};
      for (const env of data.environments) {
        const s = body[env];
        states[env] = { enabled: s.enabled, rollout: s.rollout ?? 100 };
        if (isMultivariateFlag(body)) {
          if (s.serve !== void 0) states[env].serve = s.serve;
          if (s.split !== void 0) states[env].split = s.split;
          if (s.targets !== void 0 && Object.values(s.targets).some((l) => l.length > 0)) states[env].targets = s.targets;
          continue;
        }
        const expanded = expandState(s, data.segments);
        if (expanded.allow.length > 0) states[env].allow = expanded.allow.length;
        if (expanded.deny.length > 0) states[env].deny = expanded.deny.length;
        if (expanded.allowSegments.length > 0) states[env].allowSegments = expanded.allowSegments;
        if (expanded.denySegments.length > 0) states[env].denySegments = expanded.denySegments;
      }
      const entry = { description: String(body["description"]), findings: flagFindings(data, flag, today), states };
      if (isMultivariateFlag(body)) {
        entry.type = body["type"];
        entry.variants = body["variants"];
        entry.off = String(body["off"]);
      }
      if (body["lifetime"] !== void 0) entry.lifetime = body["lifetime"];
      if (body["expires"] !== void 0) entry.expires = String(body["expires"]);
      flags[flag] = entry;
    }
    const project = { sha: file.sha, environments: data.environments, flags };
    if (data.segments && Object.keys(data.segments).length > 0) {
      const unused = new Set(unusedSegments(data));
      project.segments = {};
      for (const [name2, segment] of Object.entries(data.segments)) {
        project.segments[name2] = { description: segment.description, keys: segment.keys.length, used: !unused.has(name2) };
      }
    }
    projects[data.project] = project;
  }
  return {
    repository: instance.repository,
    revision: head,
    canPush: repo.permissions.push,
    environments: instance.environments,
    projects,
    invalid,
    pullRequests
  };
}
var SHA_RE = /^[0-9a-f]{40}$/;
async function loadDeploys(api, liveRevision, sha) {
  if (sha === null || !SHA_RE.test(sha)) throw new PanelFailure("bad_request", ["sha must be a 40-character lowercase hex commit"]);
  const runs = await api.deployRuns(DEPLOY_WORKFLOW, sha);
  return { sha, live: liveRevision === sha, run: runs[0] ?? null };
}

// src/server/panel/index.ts
function jsonResponse(status, body, cookies = []) {
  const headers = panelHeaders("no-store");
  headers.set("Content-Type", CONTENT_TYPE_JSON);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
}
function errorResponse2(failure2, cookies = [], extra = {}) {
  const body = { error: failure2.code };
  if (failure2.problems) body.problems = failure2.problems;
  if (failure2.fallback) body.fallback = failure2.fallback;
  const res = jsonResponse(PANEL_ERROR_STATUS[failure2.code], body, cookies);
  for (const [k, v] of Object.entries(extra)) res.headers.set(k, v);
  return res;
}
var fail = (code, extra) => errorResponse2(new PanelFailure(code), [], extra);
function createPanel(snapshot, options2) {
  const instance = parseInstance(options2.instance);
  const assets = options2.assets ?? UI_ASSETS;
  const fetchImpl = options2.fetch ?? ((input, init) => fetch(input, init));
  const now = options2.now ?? Date.now;
  const wait = options2.wait ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const api = options2.githubApi ?? GITHUB_API;
  const web = options2.githubWeb ?? GITHUB_WEB;
  const origin = new URL(instance.address).origin;
  const redirectUri = `${origin}${PANEL_CALLBACK_PATH}`;
  function csrfOk(request) {
    return request.method === "POST" && (request.headers.get("Content-Type") ?? "").toLowerCase().startsWith("application/json") && request.headers.get("Origin") === origin && request.headers.get(PANEL_HEADER) === "1";
  }
  function asset(request, path) {
    const file = assets[path];
    if (!file) return fail("not_found");
    if (request.method !== "GET" && request.method !== "HEAD") return fail("method_not_allowed", { Allow: "GET, HEAD" });
    const headers = panelHeaders(assetCacheControl(path));
    headers.set("Content-Type", file.contentType);
    return new Response(request.method === "HEAD" ? null : file.body, { status: 200, headers });
  }
  function githubApp(secret) {
    const clientId = secret(SECRET_GITHUB_CLIENT_ID)?.trim();
    const clientSecret = secret(SECRET_GITHUB_CLIENT_SECRET)?.trim();
    return clientId && clientSecret ? { clientId, clientSecret } : void 0;
  }
  async function login(request, secret) {
    if (request.method !== "GET") return fail("method_not_allowed", { Allow: "GET" });
    const key = await importSessionKey(secret(SECRET_SESSION_KEY));
    const app = githubApp(secret);
    if (!key || !app) return fail("not_configured");
    const state = randomToken(16);
    const verifier = randomToken(32);
    const url = new URL(`${web}/login/oauth/authorize`);
    url.searchParams.set("client_id", app.clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", await pkceChallenge(verifier));
    url.searchParams.set("code_challenge_method", "S256");
    const headers = panelHeaders("no-store");
    headers.set("Location", url.toString());
    headers.append("Set-Cookie", await sealOAuth(key, { state, verifier, expires: now() + 6e5 }));
    return new Response(null, { status: 302, headers });
  }
  async function callback(request, secret) {
    if (request.method !== "GET") return fail("method_not_allowed", { Allow: "GET" });
    const key = await importSessionKey(secret(SECRET_SESSION_KEY));
    const app = githubApp(secret);
    if (!key || !app) return fail("not_configured");
    const denied = () => {
      const headers2 = panelHeaders("no-store");
      headers2.set("Location", "/?auth=failed");
      headers2.append("Set-Cookie", clearOAuthCookie());
      return new Response(null, { status: 302, headers: headers2 });
    };
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const cookie = readCookie(request.headers.get("Cookie"), OAUTH_COOKIE);
    if (!code || !state || !cookie) return denied();
    const pending = await openOAuth(key, cookie, now());
    if (!pending || !timingSafeEqual(pending.state, state)) return denied();
    const session = await exchangeCode(fetchImpl, app, { code, verifier: pending.verifier, redirectUri }, now(), { web, api });
    if (!session) return denied();
    const headers = panelHeaders("no-store");
    headers.set("Location", "/");
    headers.append("Set-Cookie", await sealSession(key, session));
    headers.append("Set-Cookie", clearOAuthCookie());
    return new Response(null, { status: 302, headers });
  }
  async function logout(request, secret) {
    if (request.method !== "POST") return fail("method_not_allowed", { Allow: "POST" });
    if (!csrfOk(request)) return fail("forbidden");
    const key = await importSessionKey(secret(SECRET_SESSION_KEY));
    const app = githubApp(secret);
    const cookie = readCookie(request.headers.get("Cookie"), SESSION_COOKIE);
    if (key && app && cookie) {
      const session = await openSession(key, cookie);
      if (session) await revokeToken(fetchImpl, app, session.accessToken, api);
    }
    return jsonResponse(200, { ok: true }, [clearSessionCookie()]);
  }
  async function readBody(request) {
    try {
      return JSON.parse(await request.text());
    } catch {
      throw new PanelFailure("bad_request", ["body must be JSON"]);
    }
  }
  const PULL_PATH_RE = /^\/panel\/api\/pulls\/(\d{1,9})(?:\/(merge|close|update))?$/;
  const SHA_RE2 = /^[0-9a-f]{40}$/;
  async function apiRoute(request, path, secret) {
    const pull = path.startsWith(PANEL_PULLS_PREFIX) ? PULL_PATH_RE.exec(path) : null;
    const pullNumber = pull ? Number(pull[1]) : 0;
    const pullAction = pull?.[2];
    const route = (() => {
      if (pull) {
        const pullCtx = (s) => ({
          api: repoApi(createGithub(fetchImpl, s.accessToken, api), instance.repository),
          instance,
          web,
          wait
        });
        if (!pullAction) return async (s) => jsonResponse(200, await previewPull(pullCtx(s), pullNumber));
        return async (s) => {
          const body = await readBody(request);
          if (typeof body !== "object" || body === null || Array.isArray(body)) throw new PanelFailure("bad_request", ["body must be a JSON object"]);
          for (const key2 of Object.keys(body)) if (key2 !== "sha") throw new PanelFailure("bad_request", [`unknown field "${key2}"`]);
          const sha = body.sha;
          if (typeof sha !== "string" || !SHA_RE2.test(sha)) throw new PanelFailure("bad_request", ["invalid sha"]);
          const run = pullAction === "merge" ? mergePull : pullAction === "close" ? closePull : updatePull;
          return jsonResponse(200, await run(pullCtx(s), pullNumber, sha));
        };
      }
      switch (path) {
        case PANEL_SESSION_PATH:
          return async (s) => jsonResponse(200, { login: s.login, avatarUrl: s.avatarUrl });
        case PANEL_STATE_PATH:
          return async (s) => jsonResponse(200, await loadState(repoApi(createGithub(fetchImpl, s.accessToken, api), instance.repository), instance, () => new Date(now())));
        case PANEL_DEPLOYS_PATH:
          return async (s) => jsonResponse(
            200,
            await loadDeploys(
              repoApi(createGithub(fetchImpl, s.accessToken, api), instance.repository),
              snapshot.revision,
              new URL(request.url).searchParams.get("sha")
            )
          );
        case PANEL_CHANGES_PATH:
          return async (s) => {
            const change = parseChange(await readBody(request));
            const result = await applyChange(
              {
                api: repoApi(createGithub(fetchImpl, s.accessToken, api), instance.repository),
                instance,
                login: s.login,
                now
              },
              change
            );
            return jsonResponse(200, result);
          };
        default:
          return void 0;
      }
    })();
    if (!route) return fail("not_found");
    const expected = path === PANEL_CHANGES_PATH || pullAction ? "POST" : "GET";
    if (request.method !== expected && !(expected === "GET" && request.method === "HEAD")) {
      return fail("method_not_allowed", { Allow: expected === "GET" ? "GET, HEAD" : "POST" });
    }
    if (expected === "POST" && !csrfOk(request)) return fail("forbidden");
    const key = await importSessionKey(secret(SECRET_SESSION_KEY));
    const app = githubApp(secret);
    if (!key || !app) return fail("not_configured");
    const cookie = readCookie(request.headers.get("Cookie"), SESSION_COOKIE);
    const stored = cookie ? await openSession(key, cookie) : void 0;
    const signedOut = () => errorResponse2(new PanelFailure("unauthorized"), cookie ? [clearSessionCookie()] : []);
    if (!stored) return signedOut();
    const fresh = await ensureFresh(fetchImpl, app, stored, now(), web);
    if (!fresh) return signedOut();
    const cookies = fresh.changed ? [await sealSession(key, fresh.session)] : [];
    try {
      const res = await route(fresh.session);
      for (const c of cookies) res.headers.append("Set-Cookie", c);
      return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
    } catch (error) {
      const failure2 = githubFailure(error);
      if (failure2.code === "unauthorized") return errorResponse2(failure2, [clearSessionCookie()]);
      return errorResponse2(failure2, cookies);
    }
  }
  return {
    async handle(request, secret) {
      const path = new URL(request.url).pathname;
      if (path === "/" || path.startsWith(PANEL_ASSETS_PREFIX)) return asset(request, path);
      if (path.startsWith(PANEL_AUTH_PREFIX)) {
        if (path === PANEL_LOGIN_PATH) return login(request, secret);
        if (path === PANEL_CALLBACK_PATH) return callback(request, secret);
        if (path === PANEL_LOGOUT_PATH) return logout(request, secret);
        return fail("not_found");
      }
      if (path.startsWith(PANEL_API_PREFIX)) return apiRoute(request, path, secret);
      return fail("not_found");
    }
  };
}

// src/server/index.ts
var BEARER_RE = /^Bearer ([^\s]+)$/i;
var CHALLENGE = { "WWW-Authenticate": 'Bearer realm="switch"' };
var HASH_RE = /^[0-9a-f]{64}$/;
function normalizeSecret(value) {
  const secret = value?.trim().toLowerCase();
  return secret !== void 0 && HASH_RE.test(secret) ? secret : void 0;
}
function authenticate(snapshot, readSecret, hash, secretName = tokenSecretName) {
  let found;
  let matches = 0;
  for (const [project, p] of Object.entries(snapshot.projects)) {
    for (const [environment, flags] of Object.entries(p.environments)) {
      const secret = normalizeSecret(readSecret(secretName(project, environment)));
      if (secret === void 0) continue;
      if (timingSafeEqual(secret, hash)) {
        matches++;
        found ??= { project, environment, flags };
      }
    }
  }
  return matches === 1 ? found : void 0;
}
function isRecord5(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function parseSnapshot(value) {
  const fail2 = (what) => {
    throw new Error(`invalid snapshot: ${what}`);
  };
  if (!isRecord5(value)) return fail2("not an object");
  if (typeof value["schemaVersion"] !== "number" || !SUPPORTED_SNAPSHOT_VERSIONS.includes(value["schemaVersion"])) {
    return fail2(`unsupported schemaVersion; expected ${SUPPORTED_SNAPSHOT_VERSIONS.join(" or ")}`);
  }
  if (typeof value["revision"] !== "string" || !REVISION_RE.test(value["revision"])) {
    return fail2(`revision; expected a 40-character lowercase hex commit or "local"`);
  }
  const projects = value["projects"];
  if (!isRecord5(projects)) return fail2("projects");
  for (const [project, p] of Object.entries(projects)) {
    if (!PROJECT_RE.test(project)) return fail2(`project name "${project}"`);
    if (!isRecord5(p) || !isRecord5(p["environments"])) return fail2(`environments of "${project}"`);
    for (const [environment, flags] of Object.entries(p["environments"])) {
      if (!ENVIRONMENT_RE.test(environment)) return fail2(`environment name "${environment}"`);
      if (!isRecord5(flags)) return fail2(`flags of "${project}/${environment}"`);
      for (const [name, state] of Object.entries(flags)) {
        if (!FLAG_RE.test(name)) return fail2(`flag name "${name}"`);
        const problems = isMultivariate(state) ? multivariateProblems(state) : stateProblems(state);
        if (problems.length > 0) return fail2(`state of "${project}/${environment}/${name}": ${problems.join("; ")}`);
      }
    }
  }
  return value;
}
function createSwitchApp(input, options2) {
  const snapshot = parseSnapshot(input);
  const app = new Hono3();
  const panel = options2.panel ? createPanel(snapshot, options2.panel) : void 0;
  app.onError((_err, c) => errorResponse("internal", safePath(c.req.raw)));
  app.all("*", async (c) => {
    const request = c.req.raw;
    const path = new URL(request.url).pathname;
    const method = request.method;
    const readOnly = method === "GET" || method === "HEAD";
    if (panel && (path === "/" || path.startsWith(PANEL_PREFIX))) {
      return panel.handle(request, (name) => options2.secret(name, c));
    }
    if (path === HEALTH_PATH) {
      if (!readOnly) return errorResponse("method_not_allowed", path, { Allow: "GET, HEAD" });
      return new Response(JSON.stringify({ ok: true, revision: snapshot.revision }), {
        status: 200,
        headers: baseHeaders(CACHE_CONTROL_ERROR)
      });
    }
    if (path === RULES_PATH) return rules(c, snapshot, options2, path, method);
    if (path !== FLAGS_PATH) return errorResponse("not_found", path);
    if (method === "OPTIONS") {
      const headers2 = withCors(new Headers(), path);
      headers2.set("Access-Control-Max-Age", String(CORS_MAX_AGE_SECONDS));
      return new Response(null, { status: 204, headers: headers2 });
    }
    if (!readOnly) {
      return errorResponse("method_not_allowed", path, { Allow: "GET, HEAD, OPTIONS" });
    }
    const bearer = BEARER_RE.exec(request.headers.get("Authorization") ?? "")?.[1];
    if (bearer === void 0 || !TOKEN_RE.test(bearer)) {
      return errorResponse("unauthorized", path, CHALLENGE);
    }
    const target = authenticate(snapshot, (name) => options2.secret(name, c), await sha256Hex(bearer));
    if (!target) {
      return errorResponse("unauthorized", path, CHALLENGE);
    }
    const key = request.headers.get(HEADER_KEY) ?? void 0;
    if (key !== void 0 && !KEY_RE.test(key)) return errorResponse("invalid_key", path);
    const body = serializeBody(await evaluate(target.flags, key), snapshot.revision);
    const etag = await etagFor(body);
    const headers = baseHeaders(CACHE_CONTROL_OK);
    headers.set("ETag", etag);
    headers.set("Vary", VARY);
    withCors(headers, path);
    if (ifNoneMatchMatches(request.headers.get("If-None-Match"), etag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(body, { status: 200, headers });
  });
  return app;
}
async function rules(c, snapshot, options2, path, method) {
  const request = c.req.raw;
  if (method !== "GET" && method !== "HEAD") return errorResponse("method_not_allowed", path, { Allow: "GET, HEAD" });
  const bearer = BEARER_RE.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (bearer === void 0 || !SERVER_TOKEN_RE.test(bearer)) return errorResponse("unauthorized", path, CHALLENGE);
  const target = authenticate(snapshot, (name) => options2.secret(name, c), await sha256Hex(bearer), serverTokenSecretName);
  if (!target) return errorResponse("unauthorized", path, CHALLENGE);
  const body = serializeRules(buildRules(snapshot, target.project, target.environment));
  const etag = await etagFor(body);
  const headers = baseHeaders(CACHE_CONTROL_OK);
  headers.set("ETag", etag);
  headers.set("Vary", "Authorization");
  if (ifNoneMatchMatches(request.headers.get("If-None-Match"), etag)) return new Response(null, { status: 304, headers });
  return new Response(body, { status: 200, headers });
}

// src/backend/backoff.ts
var MAX_BACKOFF_MS = 5 * 6e4;
function backoffDelay(failures, pollMs, retryAfterMs) {
  const exponential = Math.min(MAX_BACKOFF_MS, pollMs * 2 ** failures);
  const jitter = 0.8 + Math.random() * 0.4;
  if (retryAfterMs !== void 0) return Math.max(pollMs, retryAfterMs) + Math.random() * 1e3;
  return Math.max(pollMs, exponential * jitter);
}

// src/runtimes/node/github.ts
import { readFileSync } from "node:fs";

// src/backend/auth.ts
var encoder4 = new TextEncoder();
function base64url(bytes2) {
  let binary = "";
  for (const b of bytes2) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
function derLength(length) {
  if (length < 128) return [length];
  const bytes2 = [];
  for (let n = length; n > 0; n = Math.floor(n / 256)) bytes2.unshift(n % 256);
  return [128 | bytes2.length, ...bytes2];
}
function der(tag, body) {
  const head = [tag, ...derLength(body.length)];
  const out = new Uint8Array(head.length + body.length);
  out.set(head);
  out.set(body, head.length);
  return out;
}
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
function pkcs1ToPkcs8(pkcs1) {
  const version = Uint8Array.of(2, 1, 0);
  const algorithm = der(
    48,
    Uint8Array.of(6, 9, 42, 134, 72, 134, 247, 13, 1, 1, 1, 5, 0)
  );
  return der(48, concat(version, algorithm, der(4, pkcs1)));
}
function pemToPkcs8(pem) {
  const match2 = /-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/.exec(pem);
  if (!match2) throw new Error("switch backend: the private key is not PEM");
  const label = match2[1];
  let bytes2;
  try {
    bytes2 = Uint8Array.from(atob((match2[2] ?? "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  } catch {
    throw new Error("switch backend: the private key is not valid base64");
  }
  if (label === "RSA PRIVATE KEY") return pkcs1ToPkcs8(bytes2);
  if (label === "PRIVATE KEY") return bytes2;
  throw new Error(`switch backend: unsupported private key type "${label}"`);
}
async function importKey(pem) {
  const bytes2 = pemToPkcs8(pem);
  return crypto.subtle.importKey(
    "pkcs8",
    new Uint8Array(bytes2),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
}
async function signJwt(key, appId, nowMs) {
  const iat = Math.floor(nowMs / 1e3) - 60;
  const header = base64url(encoder4.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const payload = base64url(encoder4.encode(JSON.stringify({ iat, exp: iat + 60 + 540, iss: String(appId) })));
  const data = `${header}.${payload}`;
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder4.encode(data)));
  return `${data}.${base64url(signature)}`;
}
var REFRESH_MARGIN_MS2 = 5 * 60 * 1e3;
function installationTokenIsFresh(cached, nowMs) {
  return cached !== void 0 && cached.expiresAt - REFRESH_MARGIN_MS2 > nowMs;
}

// src/backend/sources.ts
var SECONDARY_LIMIT_MS = 6e4;
var SourceError = class extends Error {
  constructor(message, retryAfterMs) {
    super(message);
    this.retryAfterMs = retryAfterMs;
  }
  retryAfterMs;
};
async function resolveToken(token) {
  const value = typeof token === "function" ? await token() : token;
  if (typeof value !== "string" || value === "") throw new SourceError("no token");
  return value;
}
function seconds(value) {
  if (value === null || !/^\d+$/.test(value.trim())) return void 0;
  return Number(value) * 1e3;
}
function retryDelay(response, nowMs) {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter !== null) {
    const delta = seconds(retryAfter);
    if (delta !== void 0) return delta;
    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return Math.max(0, date - nowMs);
  }
  const limited = response.status === 403 || response.status === 429;
  if (limited && response.headers.get("x-ratelimit-remaining") === "0") {
    const reset = seconds(response.headers.get("x-ratelimit-reset"));
    if (reset !== void 0) return Math.max(0, reset - nowMs);
  }
  if (limited) return SECONDARY_LIMIT_MS;
  return void 0;
}
async function interpret(response, nowMs) {
  const pollMs = seconds(response.headers.get("x-poll-interval"));
  if (response.status === 304) return { kind: "notModified", pollMs };
  if (response.status === 200) {
    return { kind: "ok", text: await response.text(), etag: response.headers.get("etag") ?? void 0, pollMs };
  }
  void response.body?.cancel().catch(() => void 0);
  return { kind: "error", reason: `HTTP ${response.status}`, retryAfterMs: retryDelay(response, nowMs) };
}
function failure(error) {
  if (error instanceof SourceError) return { kind: "error", reason: error.message, retryAfterMs: error.retryAfterMs };
  return { kind: "error", reason: error instanceof Error ? error.message : "request failed", retryAfterMs: void 0 };
}
function withoutTrailingSlash(url) {
  return url.replace(/\/+$/, "");
}
function fromGitHub(options2) {
  if (!REPOSITORY_RE.test(options2.repository)) {
    throw new Error(`switch backend: repository "${options2.repository}" must be owner/name`);
  }
  const anonymous = options2.public === true;
  if ([options2.token !== void 0, options2.app !== void 0, anonymous].filter(Boolean).length !== 1) {
    throw new Error("switch backend: give exactly one of token or app");
  }
  const api = withoutTrailingSlash(options2.apiUrl ?? "https://api.github.com");
  const branch = options2.branch ?? DEFAULT_SNAPSHOT_BRANCH;
  const app = options2.app;
  let key;
  let installationId = app?.installationId === void 0 ? void 0 : String(app.installationId);
  let cached;
  let pending;
  const github = (path, request, token, init = {}) => request.fetch(`${api}${path}`, {
    ...init,
    signal: request.signal,
    headers: {
      ...token === "" ? {} : { authorization: `Bearer ${token}` },
      "x-github-api-version": "2022-11-28",
      "user-agent": "plunz-switch-backend",
      ...init.headers ?? {}
    }
  });
  async function mintInstallationToken(request) {
    if (app === void 0) throw new SourceError("no app");
    key ??= importKey(app.privateKey);
    let jwt;
    try {
      jwt = await signJwt(await key, app.appId, Date.now());
    } catch (error) {
      key = void 0;
      throw new SourceError(error instanceof Error ? error.message : "cannot sign the App JWT");
    }
    if (installationId === void 0) {
      const found = await github(`/repos/${options2.repository}/installation`, request, jwt);
      if (found.status !== 200) {
        throw new SourceError(`installation lookup: HTTP ${found.status}`, retryDelay(found, Date.now()));
      }
      const body2 = await found.json();
      if (typeof body2.id !== "number" && typeof body2.id !== "string") throw new SourceError("installation lookup: no id");
      installationId = String(body2.id);
    }
    const name = options2.repository.split("/")[1] ?? "";
    const created = await github(`/app/installations/${installationId}/access_tokens`, request, jwt, {
      method: "POST",
      headers: { accept: "application/vnd.github+json", "content-type": "application/json" },
      body: JSON.stringify({ repositories: [name], permissions: { contents: "read" } })
    });
    if (created.status !== 201 && created.status !== 200) {
      throw new SourceError(`installation token: HTTP ${created.status}`, retryDelay(created, Date.now()));
    }
    const body = await created.json();
    const expiresAt = typeof body.expires_at === "string" ? Date.parse(body.expires_at) : Number.NaN;
    if (typeof body.token !== "string" || body.token === "") throw new SourceError("installation token: no token");
    cached = { token: body.token, expiresAt: Number.isNaN(expiresAt) ? Date.now() + 36e5 : expiresAt };
    return cached.token;
  }
  async function accessToken(request) {
    if (anonymous) return "";
    if (options2.token !== void 0) return resolveToken(options2.token);
    if (installationTokenIsFresh(cached, Date.now())) return cached.token;
    pending ??= mintInstallationToken(request).finally(() => {
      pending = void 0;
    });
    return pending;
  }
  return {
    kind: "github",
    async load(request) {
      const file = options2.path === void 0 ? `${request.project}/${request.environment}.json` : options2.path.split("/").map(encodeURIComponent).join("/");
      const path = `/repos/${options2.repository}/contents/${file}?ref=${encodeURIComponent(branch)}`;
      try {
        for (let attempt = 0; ; attempt += 1) {
          const token = await accessToken(request);
          const headers = { accept: "application/vnd.github.raw+json" };
          if (request.etag !== void 0) headers["if-none-match"] = request.etag;
          const response = await github(path, request, token, { headers });
          if (response.status === 401 && app !== void 0 && attempt === 0) {
            cached = void 0;
            void response.body?.cancel().catch(() => void 0);
            continue;
          }
          return await interpret(response, Date.now());
        }
      } catch (error) {
        return failure(error);
      }
    }
  };
}

// src/runtimes/node/github.ts
var GitHubReadError = class extends Error {
  constructor(message, retryAfterMs) {
    super(message);
    this.retryAfterMs = retryAfterMs;
  }
  retryAfterMs;
};
var READ_TIMEOUT_MS = 3e4;
function createBranchFileReader(request) {
  const source = fromGitHub({
    repository: request.repository,
    branch: request.branch,
    path: request.path,
    ...request.apiBase === void 0 ? {} : { apiUrl: request.apiBase },
    ...request.app ? { app: request.app } : request.token ? { token: request.token } : { public: true }
  });
  const doFetch = request.fetch ?? fetch;
  return {
    async read(etag) {
      const result = await source.load({
        project: "",
        environment: "",
        etag,
        signal: AbortSignal.timeout(READ_TIMEOUT_MS),
        fetch: doFetch
      });
      if (result.kind === "notModified") return { status: "unchanged" };
      if (result.kind === "error") {
        throw new GitHubReadError(
          `GitHub: ${result.reason} for ${request.repository}@${request.branch}:${request.path}`,
          result.retryAfterMs
        );
      }
      return { status: "changed", text: result.text, etag: result.etag };
    }
  };
}
async function fetchBranchFile(request) {
  const { etag, ...rest } = request;
  return createBranchFileReader(rest).read(etag);
}
function githubAuthFromEnv(env) {
  const token = env["SWITCH_GITHUB_TOKEN"] || void 0;
  const appId = env["SWITCH_GITHUB_APP_ID"] || void 0;
  const pem = env["SWITCH_GITHUB_APP_PRIVATE_KEY"] || void 0;
  const pemFile = env["SWITCH_GITHUB_APP_PRIVATE_KEY_FILE"] || void 0;
  if (appId === void 0 && pem === void 0 && pemFile === void 0) return token ? { token } : {};
  if (token) throw new Error("give SWITCH_GITHUB_TOKEN or the SWITCH_GITHUB_APP_* variables, not both");
  if (appId === void 0) throw new Error("SWITCH_GITHUB_APP_ID is required with a private key");
  if (pem === void 0 === (pemFile === void 0)) {
    throw new Error("give exactly one of SWITCH_GITHUB_APP_PRIVATE_KEY or SWITCH_GITHUB_APP_PRIVATE_KEY_FILE");
  }
  let privateKey = pem;
  if (privateKey === void 0) {
    try {
      privateKey = readFileSync(pemFile, "utf8");
    } catch {
      throw new Error("cannot read SWITCH_GITHUB_APP_PRIVATE_KEY_FILE");
    }
  }
  const installationId = env["SWITCH_GITHUB_APP_INSTALLATION_ID"] || void 0;
  return { app: { appId, privateKey, ...installationId === void 0 ? {} : { installationId } } };
}

// src/runtimes/node/index.ts
var DEFAULT_BRANCH = "switch-snapshot";
var SNAPSHOT_FILE = "snapshot.json";
function makeReader(source, env) {
  if ("file" in source) {
    let last;
    return async () => {
      const text = await readFile(source.file, "utf8");
      if (text === last) return void 0;
      last = text;
      return text;
    };
  }
  if ("github" in source) {
    const g = source.github;
    if (g.token !== void 0 && g.app !== void 0) throw new Error("switch: give one of token or app, not both");
    const auth = g.token !== void 0 || g.app !== void 0 ? { token: g.token, app: g.app } : githubAuthFromEnv(env);
    const reader = createBranchFileReader({
      repository: g.repository,
      branch: g.branch ?? DEFAULT_BRANCH,
      path: SNAPSHOT_FILE,
      ...auth,
      fetch: g.fetch,
      apiBase: g.apiBase
    });
    let etag;
    return async () => {
      const result = await reader.read(etag);
      if (result.status === "unchanged") return void 0;
      etag = result.etag;
      return result.text;
    };
  }
  let done = false;
  return () => {
    if (done) return void 0;
    done = true;
    return JSON.stringify(source.snapshot);
  };
}
function toError(value) {
  return value instanceof Error ? value : new Error(String(value));
}
function createSwitchNodeServer(options2) {
  const baseEnv = options2.env;
  const read = makeReader(options2.source, baseEnv ?? process.env);
  const first = read();
  return first instanceof Promise ? first.then((text) => assemble(options2, read, text)) : assemble(options2, read, first);
}
function assemble(options2, read, firstText) {
  const baseEnv = options2.env;
  const onError = options2.onError ?? ((e) => void process.stderr.write(`switch: snapshot refresh failed: ${e.message}
`));
  const build = (text) => {
    const value = JSON.parse(text);
    return {
      app: createSwitchApp(value, {
        secret: (name, c) => c.env?.[name],
        ...options2.panel ? { panel: options2.panel } : {}
      }),
      revision: parseSnapshot(value).revision
    };
  };
  let current = build(firstText);
  let polling;
  let failures = 0;
  let retryAfterMs;
  const refresh = () => polling ??= (async () => {
    try {
      const text = await read();
      failures = 0;
      if (text === void 0) return false;
      current = build(text);
      return true;
    } catch (error) {
      failures += 1;
      retryAfterMs = error instanceof GitHubReadError ? error.retryAfterMs : void 0;
      onError(toError(error));
      return false;
    } finally {
      polling = void 0;
    }
  })();
  const fetchRequest = async (request, env) => {
    try {
      return await current.app.fetch(request, env ?? baseEnv ?? process.env);
    } catch {
      return errorResponse("internal", safePath(request));
    }
  };
  let server;
  let timer;
  let closed = false;
  return {
    fetch: fetchRequest,
    revision: () => current.revision,
    refresh,
    listen() {
      return new Promise((resolve, reject) => {
        const hostname = options2.hostname ?? "127.0.0.1";
        const s = serve({ fetch: (request) => fetchRequest(request), port: options2.port ?? 8787, hostname });
        s.once("error", reject);
        s.once("listening", () => {
          server = s;
          closed = false;
          const interval = options2.pollIntervalMs ?? 3e4;
          if (interval > 0 && !("snapshot" in options2.source)) {
            const next = () => {
              if (closed) return;
              const delay = failures === 0 ? interval : backoffDelay(failures, interval, retryAfterMs);
              timer = setTimeout(() => void refresh().finally(next), delay);
              timer.unref();
            };
            next();
          }
          resolve({ port: s.address().port, hostname });
        });
      });
    },
    close() {
      closed = true;
      if (timer) clearTimeout(timer);
      timer = void 0;
      const s = server;
      server = void 0;
      if (!s) return Promise.resolve();
      return new Promise((resolve) => {
        s.close(() => resolve());
        s.closeAllConnections();
      });
    }
  };
}
export {
  SNAPSHOT_FILE,
  createSwitchNodeServer,
  fetchBranchFile,
  githubAuthFromEnv,
  parseSnapshot
};
