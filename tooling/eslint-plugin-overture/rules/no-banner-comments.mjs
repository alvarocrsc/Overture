const BANNER_PATTERN = /[─━═]{2,}|-{4,}|={4,}/;

const noBannerComments = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow section banner comments such as // ─── Helpers ─── or // ---------.',
    },
    messages: {
      banner:
        'Section banners are not allowed. Delete it; if the file needs sections, split it into modules or extract well-named functions.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (BANNER_PATTERN.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: 'banner' });
          }
        }
      },
    };
  },
};

export default noBannerComments;
