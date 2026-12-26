import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";
import css from "../styles.css?url";
export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1, viewport-fit=cover",
			},
			{ title: "A Little Wish · 生日快乐 | YUMG Paper Studio" },
			{
				name: "description",
				content:
					"一份可以拿起、翻看与合起的生日贺卡。让烫金的纸边接住光，许一个心愿。",
			},
		],
		links: [
			{ rel: "stylesheet", href: css },
			{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
		],
	}),
	notFoundComponent: () => (
		<main className="missing">
			<h1>没有这张贺卡</h1>
			<a href="/">回到生日贺卡 →</a>
		</main>
	),
	shellComponent: ({ children }: { children: ReactNode }) => (
		<html lang="zh-CN">
			<head>
				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	),
});
