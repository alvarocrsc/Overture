const HELPER_MODULE = 'src/utils/zip-archive.ts';
const HELPER_FUNCTION = 'openZipArchive';
const INFLATING_METHODS = new Set(['getData', 'getDataAsync']);

function staticPropertyName(property, computed) {
  if (!computed && property.type === 'Identifier') return property.name;
  if (property.type === 'Literal' && typeof property.value === 'string') return property.value;
  if (property.type === 'TemplateLiteral' && property.expressions.length === 0) {
    return property.quasis[0].value.cooked;
  }
  return null;
}

function isInsideHelper(context, node) {
  const filename = context.filename.replaceAll('\\', '/');
  if (!filename.endsWith(`/${HELPER_MODULE}`)) return false;
  return context.sourceCode
    .getAncestors(node)
    .some(
      (ancestor) => ancestor.type === 'FunctionDeclaration' && ancestor.id?.name === HELPER_FUNCTION,
    );
}

const noUncheckedZipRead = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Allow ZIP entries to be inflated only inside openZipArchive, after their declared size is checked.',
    },
    messages: {
      uncheckedRead:
        '{{method}}() inflates a ZIP entry with no size limit of its own. Read entries through openZipArchive(filePath, limits).readText(entryPath) from src/utils/zip-archive.ts, which checks the declared size against the per-entry cap and the running total first. Only openZipArchive may call {{method}}().',
    },
    schema: [],
  },
  create(context) {
    function check(node, method) {
      if (method === null || !INFLATING_METHODS.has(method)) return;
      if (isInsideHelper(context, node)) return;
      context.report({ node, messageId: 'uncheckedRead', data: { method } });
    }

    return {
      MemberExpression(node) {
        check(node, staticPropertyName(node.property, node.computed));
      },
      'ObjectPattern > Property'(node) {
        check(node, staticPropertyName(node.key, node.computed));
      },
    };
  },
};

export default noUncheckedZipRead;
