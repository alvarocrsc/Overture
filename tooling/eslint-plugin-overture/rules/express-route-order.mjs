const ROUTE_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'all']);

function routeOf(node) {
  const { callee, arguments: args } = node;
  if (callee.type !== 'MemberExpression' || callee.object.type !== 'Identifier') return null;
  if (callee.property.type !== 'Identifier' || !ROUTE_METHODS.has(callee.property.name)) return null;
  const [path] = args;
  if (path?.type !== 'Literal' || typeof path.value !== 'string' || !path.value.startsWith('/')) return null;
  if (/[*{}()]/.test(path.value)) return null;
  return {
    node,
    owner: callee.object.name,
    method: callee.property.name,
    path: path.value,
    segments: path.value.split('/').filter(Boolean),
  };
}

function isParam(segment) {
  return segment.startsWith(':');
}

function shadows(earlier, later) {
  if (earlier.owner !== later.owner) return false;
  if (earlier.method !== later.method && earlier.method !== 'all') return false;
  if (earlier.segments.length !== later.segments.length) return false;
  let literalCaughtByParam = false;
  for (const [index, segment] of earlier.segments.entries()) {
    const laterSegment = later.segments[index];
    if (isParam(segment)) {
      if (!isParam(laterSegment)) literalCaughtByParam = true;
    } else if (segment !== laterSegment) {
      return false;
    }
  }
  return literalCaughtByParam;
}

const expressRouteOrder = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require routes with a literal path segment to be declared before routes with a parameter in the same position.',
    },
    messages: {
      shadowed:
        "{{method}} '{{path}}' is unreachable: '{{shadowingPath}}' (line {{line}}) matches it first. Declare '{{path}}' before '{{shadowingPath}}'.",
    },
    schema: [],
  },
  create(context) {
    const routes = [];
    return {
      CallExpression(node) {
        const route = routeOf(node);
        if (route === null) return;
        const shadowing = routes.find((earlier) => shadows(earlier, route));
        if (shadowing !== undefined) {
          context.report({
            node,
            messageId: 'shadowed',
            data: {
              method: route.method.toUpperCase(),
              path: route.path,
              shadowingPath: shadowing.path,
              line: String(shadowing.node.loc.start.line),
            },
          });
        }
        routes.push(route);
      },
    };
  },
};

export default expressRouteOrder;
