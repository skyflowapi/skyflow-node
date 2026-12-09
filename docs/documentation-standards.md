# Documentation and README standards

Rules for writing or updating `README.md` files, samples, `docs/*.md`, and code
comments in this repo. The root `CLAUDE.md` points here; it is not loaded automatically.

## Which document to update

| Change | Update |
|---|---|
| New or changed `skyflow-node` API | `skyvault/README.md`, `docs/api_reference.md`, a sample in `skyvault/samples/` |
| New or changed `skyflow-flowvault-node` API | `flowvault/README.md`, a sample in `flowvault/samples/` |
| Detect request, response, or configuration types | The Detect section of `docs/api_reference.md`, and both SDK READMEs |
| Credentials or token generation | `docs/auth_credentials.md` |
| Client setup, multi-vault, log level | `docs/advanced_initialization.md` |
| Deprecating or replacing a `skyflow-node` method | The matching migration guide: `docs/migrate_to_v2.md` or `docs/migrate_detect.md` |
| New package, or a change to the repo layout | Root `README.md` |

- The root `README.md` is a short index. Keep API detail out of it.
- Do not add entries to `CHANGELOG.md`. It is a stub; release notes are written
  on the GitHub release.
- The SDK READMEs live in their workspace folders, so their links to `docs/`
  are written as `../docs/...`.

## Core writing principles

When creating or updating documentation (including README.md, samples, and code comments):

1. **Research-driven creation**: Thoroughly research existing docs before writing. Create original content that addresses specific user scenarios—don't copy existing material.

2. **Context-driven updates**: Analyze content structure and identify specific sections requiring changes. Improve clarity, accuracy, and completeness through thoughtful revision.

3. **Quality assurance**: Resolve all IDE warnings and errors before finalizing. Iterate until documentation passes validation checks.

4. **Consistency first**: Maintain uniform formatting, terminology, and structure while adapting content to user needs.

## README.md Maintenance

The README.md follows specific standards for SDK documentation:

**Structure requirements:**
- **Project identification**: Name at top, clear owner/author identification, repository URL
- **Project evaluation**: Describe what the project *does* (not what it's *made of*)—focus on user benefits
  - Use patterns like: "With Skyflow Node SDK you can securely handle sensitive data..."
  - Write in second person (you), use action verbs, avoid passive voice
  - Describe who may use it and under what terms (MIT license)
- **Usage help**: Prerequisites, installation steps, quickstart that works on first try
- **Engagement**: Links to docs, support channels, contribution guidelines

**Writing style:**
- **Voice**: Conversational but professional, use second person ("you")
- **Sentences**: Under 26 words when possible, active voice, present tense
- **Instructions**: Start with verbs ("Create", "Configure", "Call")
- **Code formatting**: Single backticks for inline code (filenames, class names, methods), fenced blocks for multi-line examples
- **Links**: Descriptive text rather than raw URLs
- **Emphasis**: `_italics_` for key terms/concepts, `**bold**` for UI elements

**Content organization:**
- Lead with most important information
- Break up text with headers, lists, formatting
- Use parallel structure in lists
- Keep README under 10-12 screens—move extensive content to separate docs
- Add table of contents if README exceeds 3-4 screens

## Code Examples in Documentation

All code examples must:
- Be **complete and working**—avoid placeholder or empty examples
- Include **realistic values** that demonstrate actual usage
- Add **explanatory comments** for key parts
- Show **error handling patterns** with `SkyflowError`
- Match the **class-based Request/Response/Options pattern**

**Good example pattern:**
```typescript
// Step 1: Configure credentials
const credentials: Credentials = {
  apiKey: 'your-skyflow-api-key',
};

// Step 2: Create request with actual data structure
const insertReq = new InsertRequest('table_name', [
  { card_number: '4111111111111112', cardholder_name: 'John Doe' }
]);

// Step 3: Configure options using setters
const insertOptions = new InsertOptions();
insertOptions.setReturnTokens(true);

// Step 4: Execute with error handling
try {
  const response = await skyflowClient.vault(vaultId).insert(insertReq, insertOptions);
  console.log('Insert response:', response);
} catch (error) {
  if (error instanceof SkyflowError) {
    console.error({
      code: error.error?.httpCode,
      message: error.message
    });
  }
}
```

## Progressive Disclosure Pattern

When documenting features:
1. **Quickstart**: Minimal working example with most common use case
2. **Basic usage**: Core functionality with clear explanations
3. **Advanced options**: Link to detailed docs for complex scenarios
4. **Related concepts**: Cross-reference to related features

## Formatting Standards

- **Line length**: 80-character limit for readability (except URLs/code blocks)
- **Indentation**: 2 spaces (never tabs)
- **Code blocks**: Always include language identifier
- **Tables**: Use for structured comparisons (error codes, options, parameters)
- **Lists**: Use for sequential steps or feature enumerations

## Testing Documentation

Before finalizing any documentation:
1. **Test all code examples**—every snippet must execute successfully
2. **Verify all links** work and point to correct locations
3. **Check for consistency** with existing terminology and patterns
4. **Validate formatting** matches project standards
5. **Review for completeness**—ensure all required sections present
