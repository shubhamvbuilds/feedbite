import animate from "tailwindcss-animate";
import type { Config } from "tailwindcss";

export default {
	darkMode: ["class"],
	content: ["./index.html", "./src/**/*.{ts,tsx}"],
	prefix: "",
	theme: {
		extend: {
			fontFamily: {
				sans: ['"Instrument Sans Variable"', "system-ui", "-apple-system", '"Segoe UI"', "Roboto", "sans-serif"],
				serif: ['"Newsreader Variable"', "Georgia", "serif"],
				mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
			},
			colors: {
				// Feedbite ramp (see src/index.css)
				paper: "hsl(var(--paper))",
				sheet: "hsl(var(--sheet))",
				raised: "hsl(var(--raised))",
				ink: {
					DEFAULT: "hsl(var(--ink))",
					2: "hsl(var(--ink-2))",
					3: "hsl(var(--ink-3))",
				},
				pencil: {
					DEFAULT: "hsl(var(--pencil))",
					ink: "hsl(var(--pencil-ink))",
				},
				hairline: "hsl(var(--ink) / 0.1)",

				// shadcn aliases
				border: "hsl(var(--border))",
				input: "hsl(var(--input))",
				ring: "hsl(var(--ring))",
				background: "hsl(var(--background))",
				foreground: "hsl(var(--foreground))",
				primary: {
					DEFAULT: "hsl(var(--primary))",
					foreground: "hsl(var(--primary-foreground))",
				},
				secondary: {
					DEFAULT: "hsl(var(--secondary))",
					foreground: "hsl(var(--secondary-foreground))",
				},
				destructive: {
					DEFAULT: "hsl(var(--destructive))",
					foreground: "hsl(var(--destructive-foreground))",
				},
				muted: {
					DEFAULT: "hsl(var(--muted))",
					foreground: "hsl(var(--muted-foreground))",
				},
				accent: {
					DEFAULT: "hsl(var(--accent))",
					foreground: "hsl(var(--accent-foreground))",
				},
				popover: {
					DEFAULT: "hsl(var(--popover))",
					foreground: "hsl(var(--popover-foreground))",
				},
				card: {
					DEFAULT: "hsl(var(--card))",
					foreground: "hsl(var(--card-foreground))",
				},
			},
			borderRadius: {
				lg: "var(--radius)",
				md: "calc(var(--radius) - 2px)",
				sm: "calc(var(--radius) - 4px)",
			},
			boxShadow: {
				// Light theme depth: neutral, soft, small
				small: "0 1px 2px rgba(31, 27, 22, 0.05)",
				float: "0 8px 24px rgba(31, 27, 22, 0.07)",
			},
			transitionTimingFunction: {
				out: "cubic-bezier(0.22, 1, 0.36, 1)",
			},
		},
	},
	plugins: [animate],
} satisfies Config;
