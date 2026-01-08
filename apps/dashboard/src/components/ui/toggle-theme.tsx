'use client';

import React from 'react';
import { MonitorCogIcon, MoonStarIcon, SunIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useSettings } from '@/lib/settings/provider';

const THEME_OPTIONS = [
	{
		icon: MonitorCogIcon,
		value: 'system' as const,
	},
	{
		icon: SunIcon,
		value: 'light' as const,
	},
	{
		icon: MoonStarIcon,
		value: 'dark' as const,
	},
];

export function ToggleTheme() {
	const { settings, updateSettings, isLoading } = useSettings();
	const [isMounted, setIsMounted] = React.useState(false);

	React.useEffect(() => {
		setIsMounted(true);
	}, []);

	if (!isMounted || isLoading) {
		return <div className="flex h-8 w-24" />;
	}

	return (
		<motion.div
			key={String(isMounted)}
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			transition={{ duration: 0.3 }}
			className="bg-muted/80 inline-flex items-center overflow-hidden rounded-md border"
			role="radiogroup"
		>
			{THEME_OPTIONS.map((option) => (
				<button
					key={option.value}
					type="button"
					className={cn(
						'relative flex size-7 cursor-pointer items-center justify-center rounded-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
						settings.theme === option.value
							? 'text-foreground bg-background'
							: 'text-muted-foreground hover:text-foreground hover:bg-muted',
					)}
					role="radio"
					aria-checked={settings.theme === option.value}
					aria-label={`Switch to ${option.value} theme`}
					onClick={() => {
						console.log('Switching to theme:', option.value);
						void updateSettings({ theme: option.value });
					}}
				>
					{settings.theme === option.value && (
						<motion.div
							layoutId="theme-option"
							transition={{ type: 'spring', bounce: 0.1, duration: 0.75 }}
							className="border-muted-foreground/50 absolute inset-0 rounded-md border"
						/>
					)}
					<option.icon className="size-3.5 relative z-10" />
				</button>
			))}
		</motion.div>
	);
}
