## Project Configuration

- **Language**: TypeScript
- **Package Manager**: pnpm
- **Add-ons**: prettier, eslint, vitest, sveltekit-adapter, drizzle, better-auth, mcp

---

You are able to use the Svelte MCP server, where you have access to comprehensive Svelte 5 and SvelteKit documentation. Here's how to use the available tools effectively:

## Available Svelte MCP Tools:

### 1. list-sections

Use this FIRST to discover all available documentation sections. Returns a structured list with titles, use_cases, and paths.
When asked about Svelte or SvelteKit topics, ALWAYS use this tool at the start of the chat to find relevant sections.

### 2. get-documentation

Retrieves full documentation content for specific sections. Accepts single or multiple sections.
After calling the list-sections tool, you MUST analyze the returned documentation sections (especially the use_cases field) and then use the get-documentation tool to fetch ALL documentation sections that are relevant for the user's task.

### 3. svelte-autofixer

Analyzes Svelte code and returns issues and suggestions.
You MUST use this tool whenever writing Svelte code before sending it to the user. Keep calling it until no issues or suggestions are returned.

### 4. playground-link

Generates a Svelte Playground link with the provided code.
After completing the code, ask the user if they want a playground link. Only call this tool after user confirmation and NEVER if code was written to files in their project.

---

## Framework & Syntax

- Use Svelte 5 runes syntax ($props, $state, $derived, etc.) @https://svelte.dev/docs/svelte/llms.txt
- Use SvelteKit conventions @https://kit.svelte.dev/docs/llms.txt
- Use GSAP for animations @https://gsap.com/llms.txt
- Use TypeScript for type safety

## Naming Conventions

- camelCase: variables, functions, classes, custom elements, id
- PascalCase: components, interfaces, types

## Code Style & Formatting

- Tabs (not spaces), single quotes, no trailing commas, 100 char width
- Prefer const over let, meaningful variable names
- Use Prettier + ESLint for consistency

## CSS & Styling

- ❌ Never use Tailwind CSS
- ✅ Use CSS custom properties for theming (--primaryColor, --contrastColor, etc.)
- ✅ Use OKLCH color space when possible
- ✅ Prefer CSS Grid over Flexbox for layouts
- ✅ Use clamp() for responsive typography
- ✅ Use @keyframes for simple animations, GSAP for complex/scroll-triggered
- ✅ Implement dark/light theme support with CSS custom properties

## Component Structure

- Keep components small and focused (< 100 lines)
- Co-locate styles with <style> blocks
- Use semantic HTML and proper accessibility attributes
- Follow existing patterns (see Card.svelte, EventCard.svelte)

## File Organization

- Group related files in directories (images/, components/, etc.)
- Use index.js for barrel exports
- Use descriptive file names

## Project-Specific Requirements

- Use existing color scheme: --primaryColor (oklch), --contrastColor, --backgroundColor
- Follow card component patterns (Card.svelte, EventCard.svelte, HomePageCard.svelte)
- Use existing animation patterns (cardsIn keyframes)
- Optimize images with Cloudinary
- Use pnpm, Vite, PostCSS

## Performance & Best Practices

- Implement proper error handling and loading states
- Use proper meta tags and SEO practices
- Write clean, readable, maintainable code
