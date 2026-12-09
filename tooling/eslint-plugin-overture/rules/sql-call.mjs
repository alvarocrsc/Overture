const SQL_HELPERS = new Set(['query', 'queryMany', 'execute', 'executeMany']);

export function sqlHelperName(callExpression) {
  const { callee } = callExpression;
  return callee.type === 'Identifier' && SQL_HELPERS.has(callee.name) ? callee.name : null;
}

export function fixedSqlText(node) {
  if (node === undefined) return null;
  if (node.type === 'Literal') return typeof node.value === 'string' ? node.value : null;
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked;
  }
  return null;
}
