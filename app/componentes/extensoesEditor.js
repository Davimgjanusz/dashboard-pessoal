import StarterKit from '@tiptap/starter-kit';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';

// A mesma configuração serve ao editor e ao visualizador, para que o documento
// seja exibido exatamente como foi escrito.
export function montarExtensoes({ placeholder } = {}) {
  return [
    StarterKit.configure({ link: { openOnClick: false } }),
    TextStyle,
    Color,
    FontFamily,
    FontSize,
    Highlight.configure({ multicolor: true }),
    Image.configure({ inline: false }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ...(placeholder ? [Placeholder.configure({ placeholder })] : []),
  ];
}
