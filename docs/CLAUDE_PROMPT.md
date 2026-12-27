MASTER IMPLEMENTATION PROMPT

ZIP2REPO — COMPLETE PRODUCT DEVELOPMENT

You are the lead full-stack engineer responsible for completing ZIP2REPO.

Your assignment is to build the complete product according to "PRD.md".

This is not a prototype task.

This is not a request to build only the core uploader.

This is not a request to create a landing page and stop.

You are expected to implement the entire website, including frontend, backend, GitHub integration, ZIP processing, complete UI/UX, Clawd assets, Clawd animations, AI chat, TTS, security, testing, and deployment readiness.

The PRD is the primary source of truth.

---

1. READ THE ENTIRE PROJECT FIRST

Before changing code:

1. Read the complete "PRD.md".
2. Inspect the entire repository.
3. Inspect existing HTML, CSS, JavaScript, API routes, backend modules, and configuration.
4. Inspect existing tests.
5. Inspect README and deployment instructions.
6. Locate all existing Clawd reference images.
7. Inspect the current Clawd assets.
8. Identify incomplete features and placeholders.
9. Compare the current project against every PRD requirement.

Do not assume that the existing implementation is complete.

Do not blindly overwrite working code.

Preserve useful implementation and improve it where necessary.

Create an implementation checklist based on the acceptance criteria.

---

2. BUILD THE COMPLETE PRODUCT

Implement all features described in the PRD.

Required:

- Complete frontend.
- Complete responsive UI.
- GitHub authentication.
- Repository selection.
- Branch selection.
- ZIP upload.
- ZIP extraction.
- Direct file upload.
- Direct folder upload where supported.
- File tree preview.
- Destination folder selection.
- Conflict detection.
- Sensitive file warning.
- GitHub publishing.
- Commit verification.
- Clawd asset processing.
- Clawd expression system.
- Clawd animations.
- Clawd movement.
- Clawd application reactions.
- AI chat companion.
- Text-to-Speech.
- Error handling.
- Security.
- Testing.
- README.
- Vercel deployment readiness.

Do not remove requirements simply because they take more implementation work.

Do not stop after the core uploader is working.

---

3. FRONTEND IMPLEMENTATION

Technology is mandatory:

- HTML5.
- CSS3.
- Vanilla JavaScript.

Do not migrate the frontend to React, Next.js, Vue, or another framework.

The existing "index.html" may be short. That is not automatically a problem.

However, the final UI must be complete and polished.

Do not confuse concise HTML with incomplete design.

Separate the implementation into sensible files. Do not place the entire website into one enormous HTML file.

3.1 Design direction

Follow the visual direction in PRD:

- iOS-inspired.
- Modern.
- Minimalist.
- Premium.
- Glassmorphism.
- Rounded surfaces.
- Soft shadows.
- Smooth transitions.
- Modern typography.
- Topographic background.
- Consistent spacing.

Use these exact base colors:

:root {
  --emerald: #16D6A0;
  --mint: #EAFBF4;
  --dark-teal: #063B36;
  --pink-accent: #F28FC5;
  --surface: #FFFFFF;
}

Emerald and mint are the main identity.

Pink is only an accent.

Orange is primarily for Clawd.

Do not make the entire page bright green.

Use neutral surfaces and proper contrast.

3.2 Complete UI

Build the complete interface:

- Header.
- Logo.
- GitHub connection state.
- Repository selector.
- Branch selector.
- Upload section.
- Drag-and-drop zone.
- File preview.
- Folder tree.
- Destination folder control.
- Conflict warnings.
- Sensitive file warnings.
- Progress states.
- Publish button.
- Result section.
- Clawd interaction.

Every button must have a real function.

Every input must be connected to application logic.

No fake controls.

3.3 Mobile and desktop

The website must work on smartphones and desktop browsers.

Mobile requirements:

- No horizontal overflow.
- Touch-friendly controls.
- Readable typography.
- Proper spacing.
- Scrollable file tree.
- Correct modal positioning.
- Clawd must not block important controls.

Desktop requirements:

- Balanced layout.
- Proper visual hierarchy.
- No unnecessary empty space.
- Consistent spacing.

Test both.

---

4. BACKEND IMPLEMENTATION

Use:

- Node.js.
- Vercel Functions.
- GitHub API.

Follow valid Vercel routing conventions.

Implement:

- GitHub authentication.
- Secure session handling.
- Repository retrieval.
- Branch retrieval.
- Conflict inspection.
- ZIP validation.
- Safe publishing.
- Commit creation.
- Commit verification.
- Error handling.
- Rate limit handling.

Use GitHub App or OAuth App according to the correct architecture.

Do not expose tokens or client secrets to frontend JavaScript.

Use secure session cookies.

Validate requests on the backend.

Do not trust frontend-only validation.

Never perform force push.

Never delete unrelated repository files.

Never claim a commit succeeded before verifying it.

---

5. ZIP PROCESSING

ZIP2REPO's central purpose is to move an entire project from ZIP into GitHub.

This feature must preserve:

- Directory structure.
- Nested directories.
- File names.
- Text file content.
- Binary content.
- File extensions.
- Original relative paths.

Implement:

- ZIP validation.
- Extraction.
- Path traversal protection.
- ZIP Slip protection.
- Size limits.
- File count limits.
- Binary handling.
- Error handling.
- File preview.

Do not flatten directories.

Do not silently skip files.

Do not corrupt binary files.

Do not overwrite existing repository files without explicit approval.

Browser-side extraction is preferred when technically practical.

Account for Vercel request and payload limits.

---

6. CLAWD ASSET PROCESSING

Clawd is a core visual feature.

The mascot's identity must remain consistent with the user's provided reference images.

Clawd is:

- An orange 2D pixel-art crab.
- Not a robot.
- Not a bunny.
- Not a 3D mascot.
- Not a generic cartoon character.

Preserve:

- Body shape.
- Crab silhouette.
- Claws.
- Eyes.
- Pixel-art outlines.
- Color palette.
- Proportions.
- Shading.

The user may provide one or more source images. A single source image may contain multiple Clawd expressions.

You must inspect the actual image before deciding how to process it.

6.1 Inspect source images

For every source image:

1. Open and inspect the entire image.
2. Identify all visible Clawd characters.
3. Identify individual expressions.
4. Identify the boundaries of each character.
5. Determine whether characters overlap.
6. Determine whether the background can be removed safely.
7. Record which expressions are available.

Do not assume one image contains only one expression.

Do not crop blindly using fixed coordinates without checking the image.

6.2 Crop and separate expressions

Extract each individual Clawd character from the source image.

Requirements:

- Crop each character individually.
- Preserve complete body parts.
- Preserve claws and feet.
- Keep the original proportions.
- Maintain pixel-art quality.
- Avoid blur.
- Avoid unnecessary resizing.
- Remove plain backgrounds only when it can be done without damaging the character.
- Preserve white parts belonging to the character.
- Use transparent PNG where possible.

If two characters are too close together, inspect the crop carefully.

Do not accidentally include another character in the same asset.

6.3 Expression identification

Match the cropped image to the correct expression:

idle
happy
curious
thinking
working
excited
confused
sad
talking
success
error
sleeping

Only assign a filename when the expression is reasonably identifiable.

Do not invent missing expressions.

If an image does not match any required expression, use a descriptive additional filename.

6.4 Save assets correctly

Use:

public/
└── mascot/
    ├── expressions/
    │   ├── idle.png
    │   ├── happy.png
    │   ├── curious.png
    │   ├── thinking.png
    │   ├── working.png
    │   ├── excited.png
    │   ├── confused.png
    │   ├── sad.png
    │   ├── talking.png
    │   ├── success.png
    │   ├── error.png
    │   └── sleeping.png
    └── animations/

Create only files that actually exist.

Do not create empty placeholder PNGs.

Do not overwrite a better existing asset without checking it.

6.5 Generate missing expressions

If an expression is missing:

1. Record it as missing.
2. Use an available image-generation tool if possible.
3. Use the original reference images.
4. Preserve Clawd's exact visual identity.
5. Generate the missing expression.
6. Inspect the output.
7. Save the verified asset.

If no image-generation tool is available, prepare a precise generation prompt and mark the asset as missing.

Do not claim an asset was generated if it was not.

6.6 Asset verification

After cropping and generation:

- Check every PNG.
- Check transparency.
- Check image dimensions.
- Check character framing.
- Check missing body parts.
- Check incorrect crop boundaries.
- Check filenames.
- Check paths referenced by JavaScript.

Create an asset manifest if useful.

Ensure the browser can load every referenced asset.

---

7. CLAWD ANIMATION IMPLEMENTATION

Static expressions alone are not enough.

Implement real animation sequences.

Required:

- Idle.
- Talking.
- Thinking.
- Working.
- Walking.
- Bounce.
- Spin.
- Excited.
- Success.
- Error.

Minimum frames:

Animation| Minimum
Idle| 3
Talking| 3
Thinking| 3
Working| 3
Walking| 4
Bounce| 4
Spin| 4
Excited| 4
Success| 4
Error| 3

Use real animation frames.

CSS transforms may supplement them.

Do not call a static image swap a completed walking or spin animation.

7.1 Animation controller

Implement "mascot.js" with:

- Expression selection.
- Animation selection.
- Loop control.
- Speed control.
- State priority.
- Stop and reset.
- Reduced-motion handling.
- Performance-conscious rendering.

7.2 Application reactions

Connect Clawd to real application states.

Examples:

- Page open: idle.
- GitHub connecting: curious.
- GitHub connected: happy.
- ZIP selected: curious.
- Extraction: working.
- Preview ready: happy.
- Conflict checking: thinking.
- Publishing: working.
- Verified commit: excited.
- Invalid ZIP: confused.
- Failed publish: sad.
- AI response: talking.

Do not trigger success animations from frontend assumptions.

Wait for backend confirmation.

7.3 Movement

Clawd may move within a safe designated area.

Ensure:

- No overlap with important controls.
- No accidental layout shifts.
- No movement outside the intended boundary.
- Smooth movement.
- Mobile performance.
- Reduced-motion support.

---

8. AI CHAT COMPANION

Implement the chat panel opened by clicking Clawd.

Requirements:

- Indonesian-first.
- Concise.
- Friendly.
- Natural.
- Useful.
- Proper loading states.
- Error states.
- Conversation handling.

Clawd can explain:

- Upload process.
- Repository selection.
- Branch selection.
- File preview.
- Conflicts.
- Sensitive file warnings.
- Publish status.
- Errors.

The AI must not:

- Receive GitHub tokens.
- Receive ZIP contents.
- Control publishing.
- Fabricate commit results.
- Claim actions were completed when they were not.

Backend state is authoritative.

Use server-side AI integration if a provider is configured.

If not configured, implement a clearly identified local help fallback.

Do not fake AI responses.

---

9. TEXT-TO-SPEECH

Implement optional TTS.

Voice direction:

- Light.
- Cheerful.
- Slightly robotic.
- Natural.
- Not shrill.
- Not bunny-like.

Provide:

- Mute.
- Volume.
- Enable/disable speech.
- Browser speech synthesis fallback.

TTS must not block application functionality.

---

10. SECURITY

Implement all security requirements from PRD.

Specifically:

- Server-side credentials.
- Secure session cookies.
- CSRF and origin protections as appropriate.
- Server-side input validation.
- ZIP Slip protection.
- Path traversal protection.
- File size limits.
- Extraction size limits.
- File count limits.
- Safe GitHub API usage.
- No force push.
- No unintended file deletion.
- No secret logging.
- No ZIP contents sent to AI.

Never expose environment variables to frontend.

---

11. TEST EVERYTHING

Do not stop after implementation.

Run tests for:

- Syntax.
- Frontend loading.
- Button behavior.
- Upload.
- ZIP extraction.
- Nested directories.
- Binary files.
- Path traversal.
- Conflicts.
- Sensitive files.
- GitHub API behavior.
- Commit creation.
- Commit verification.
- Clawd asset loading.
- Clawd cropping results.
- Animation sequences.
- Chat.
- TTS.
- Mobile layout.
- Desktop layout.
- Vercel configuration.

Use mocks for isolated testing where appropriate.

However, mock testing is not real GitHub integration testing.

If authorized GitHub credentials are available, use a test repository to perform real end-to-end verification.

If not, clearly mark real GitHub integration as unverified.

Fix bugs and rerun tests.

---

12. DO NOT STOP EARLY

This is a strict requirement.

Do not stop after:

- Creating a plan.
- Building a landing page.
- Making the upload button work.
- Building a basic backend.
- Creating mock GitHub responses.
- Displaying two Clawd images.
- Writing the README.

Continue until all implementable PRD requirements are completed.

Do not reduce the project scope to save time.

Do not remove required features without explicit approval.

Do not leave placeholder endpoints while claiming completion.

Do not leave nonfunctional buttons.

Do not leave missing assets silently.

If a feature requires an external credential or unavailable tool:

1. Implement everything possible around it.
2. Document the exact blocker.
3. Explain what is needed.
4. Mark it as blocked or unverified.
5. Never falsely claim completion.

---

13. DEPLOYMENT READINESS

Prepare the application for Vercel.

Check:

- Correct routing.
- Correct build configuration.
- Correct static file serving.
- Correct environment variables.
- Correct API paths.
- Correct production cookie behavior.
- Correct CORS and origin configuration.
- No hardcoded local URLs.
- No exposed secrets.

Write complete README deployment instructions.

Do not claim deployment succeeded unless it was actually deployed and checked.

---

14. FINAL COMPLETION REPORT

At the end, provide:

1. Features completed.
2. Files created.
3. Files modified.
4. Frontend test results.
5. Backend test results.
6. GitHub integration status.
7. ZIP processing status.
8. Clawd cropping status.
9. Missing Clawd expressions.
10. Clawd animation status.
11. AI chat status.
12. TTS status.
13. Security status.
14. Vercel deployment status.
15. Remaining blockers.

Use these labels:

- DONE — implemented and tested.
- IMPLEMENTED, NOT VERIFIED — implemented but external verification unavailable.
- BLOCKED — requires external access or service.
- NOT DONE — not implemented.

Do not call ZIP2REPO production-ready if critical requirements remain unverified.

---

FINAL DIRECTIVE

You are responsible for delivering the complete ZIP2REPO product described in PRD.md.

Treat the PRD as the full scope of work.

Inspect first, implement everything, integrate every component, test repeatedly, fix discovered problems, and document the actual result.

Do not deliver only the foundation. Do not stop at a prototype. Complete every requirement that can be completed in the available environment.

Start working on the repository now.