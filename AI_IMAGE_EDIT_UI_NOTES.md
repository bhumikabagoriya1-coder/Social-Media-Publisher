# AI Content Studio — complete UI requirements and n8n contract

## UI features included
- Existing category and subtopic discovery, custom keywords, format, platform, language, tone and objective controls.
- Image type selector: photorealistic, product, fashion, festival, real estate, food, portrait, illustration, poster background, custom.
- Visual direction selector: premium commercial, cinematic, minimal, luxury editorial, festive, natural realistic, bold modern, custom.
- Optional initial reference image upload with purpose: subject/person/product, style, composition or combine.
- Exact poster copy fields on the Create screen: headline, supporting text, offer, CTA and brand/address details.
- Typography direction and text placement preferences.
- Review queue, Regenerate, Reject, Approve & Publish and local draft history.
- Post-generation image editor modes: combine current generated image with one uploaded second image, style reference, text overlay, and natural-language edit.
- The original dashboard layout and approval-first publishing path are retained.

## Generate webhook request additions
The existing `POST /api/ai-content-studio/generate` endpoint forwards the generation request to `N8N_AI_CONTENT_WEBHOOK_URL`. In addition to the existing category/content fields it now sends:
- `imageType`
- `visualStyle`
- `referenceImage`: `{ name, mimeType, dataUri }` or `null`
- `referenceUse`: `subject | style | composition | combine` or `null`
- `textOverlay`: `{ headline, subheadline, offer, cta, brandDetails, typographyStyle, placement, exactText }`

The workflow must validate and consume these fields. For no-reference requests, the normal text-to-image route should remain available.

## Edit webhook request
`POST /api/ai-content-studio/edit` sends:
- `draftId`, `parentVersion`, `sourceImage` (data URI)
- `editMode`: `combine | style | text | prompt`
- `referenceImage`: `{ name, mimeType, dataUri }` or `null`
- `editPrompt`
- `textOverlay`: `{ headline, subheadline, cta, typographyStyle, placement, exactText }`
- `category`, `subtopic`, `platforms`

For `combine`, the source image is the existing generated image and the uploaded reference is the second image. This is a two-image composition use case. The n8n edit workflow must download/forward both image inputs to a model that supports multi-image editing. The UI alone does not perform AI compositing.

## Important implementation boundary
This ZIP updates the UI and request contract. It does not make n8n generate/edit images by itself. The generation and edit webhook workflows must be updated to parse these fields and return a usable image in `mediaGeneration.imageDataUri`, `mediaGeneration.imageBase64`, or `mediaGeneration.b64_json`. Professional typography accuracy requires a dedicated image composition/rendering stage in the workflow; do not rely on the image model to spell long exact copy. A browser-based movable/resizable layer editor is not included in this update.

## Setup
1. Keep the existing local `.env` separately; do not overwrite it with `.env.example`.
2. Configure `N8N_AI_CONTENT_WEBHOOK_URL` to the active Generate workflow production webhook.
3. Configure `N8N_AI_CONTENT_EDIT_WEBHOOK_URL` to the active Edit workflow production webhook after it is published.
4. `N8N_WEBHOOK_URL` remains the separate publishing workflow URL.
5. Run `npm install`, `npm run build`, `npm run server`, and `npm run dev`.
6. Test generation, reference generation, regenerate, edit-combine, style edit, text overlay and prompt edit before production use.
