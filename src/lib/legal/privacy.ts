import { LEGAL, type LegalDocument } from './config'

const { siteName, operator, contactEmail, domain } = LEGAL

export const privacy: LegalDocument = {
	slug: 'privacy',
	title: 'Privacy Policy',
	updated: 'December 23, 2026',
	summary: `We collect what's needed to run your account and your games: your name, email, groups and scores. We don't sell your data, show ads or use tracking cookies. You can ask us to see, correct or delete your data at any time.`,
	sections: [
		{
			heading: 'Who we are',
			blocks: [
				`${siteName} (${domain}) is run by ${operator} ("we", "us"). This policy explains what personal information we collect when you use ${siteName}, why, and the choices you have. It goes with our [Terms of Use](/terms).`
			]
		},
		{
			heading: 'What we collect',
			blocks: [
				{
					list: [
						'Account details: your name, email address and password. Passwords are stored only in hashed form, never as readable text.',
						'Group information: the groups you create or join, your role in each (owner, admin or player), and invitations, including the email addresses of people invited.',
						'Gameplay: the games you are part of, your scores, how many questions you answered correctly, and when games were played.',
						'Sign-in records: when you sign in we store a session record with your IP address and your browser and device type (user agent), so we can keep you signed in and protect your account.',
						'Messages to us: what you send through our contact form (your name, email address and message), along with your browser type and, if you are signed in, your account ID, so we can look into it and reply.',
						'Server logs: our hosting providers automatically log technical information such as IP addresses and request times, which help keep the Service secure and working.'
					]
				},
				'We don’t ask for payment details, your location, your contacts or any sensitive personal information.'
			]
		},
		{
			heading: 'Cookies',
			blocks: [
				'We use two kinds of cookies, both needed for the Service to work as you expect:',
				{
					list: [
						'a sign-in cookie that keeps you signed in;',
						'a "theme" cookie that remembers whether you chose light or dark mode.'
					]
				},
				'We don’t use advertising, analytics or cross-site tracking cookies.'
			]
		},
		{
			heading: 'How we use your information',
			blocks: [
				{
					list: [
						'to create and secure your account and keep you signed in;',
						'to run groups, games, leaderboards and seasons;',
						'to show your name and scores to the other members of your groups;',
						'to prevent cheating, abuse and security problems, and to fix bugs;',
						'to answer you when you contact us;',
						'to meet legal obligations.'
					]
				},
				'We don’t sell your personal information, share it for advertising, or use it to build profiles about you.'
			]
		},
		{
			heading: 'Who can see your information',
			blocks: [
				'Members of a group you belong to can see your display name, your scores and the games you played in that group. If you have not set a display name, your email address may be shown instead. Group owners and admins can also see the email addresses of their members. Scores can also be seen outside the group if a member publishes them (see “Public scoreboard links” below).',
				'We use a few service providers to run the Service. They handle data only on our behalf:',
				{
					list: [
						'[Cloudflare Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) checks that contact form messages come from a person. It looks at your IP address and browser details when you open the form.',
						'[Resend](https://resend.com) delivers our emails, including messages sent through the contact form.',
						'[Neon](https://neon.com) stores our database, on servers in the United States (AWS US East).',
						'[Cloudflare](https://www.cloudflare.com) hosts the website and the real-time game servers, through its PartyKit platform.',
						"[Google Fonts](https://fonts.google.com) serves the site's fonts. When a page loads, your browser requests the fonts from Google, which receives your IP address and browser details. See [Google's privacy policy](https://policies.google.com/privacy)."
					]
				},
				'We may also share information if the law requires it, to protect the rights and safety of our users or others, or as part of a sale or transfer of the Service, in which case this policy would continue to apply to your information.'
			]
		},
		{
			heading: 'Public scoreboard links',
			blocks: [
				'Any member of a group can publish a scoreboard from it as a picture with a public link. Nothing is published unless a member chooses to do so.',
				{
					list: [
						'The picture can show the group’s name, the date or period, and the display names, ranks and points of the players at the top of the board and of the member who shared it. Email addresses are left out.',
						'Anyone who has the link can see it, without signing in. We ask search engines not to list these pages, but people can pass the link on.',
						'The member who published it, and the group’s owners and admins, can remove it from the link’s page. Each group keeps only its 20 most recent links; older ones are deleted automatically.',
						'Apps and websites where a link was posted, and people who saw it, may keep their own copies of the picture, which we can’t remove.'
					]
				},
				`If a public scoreboard shows your name and you want it taken down, email ${contactEmail} with the link.`
			]
		},
		{
			heading: 'How long we keep it',
			blocks: [
				'We keep your account information while your account is open. Game results stay in your groups’ history so that past leaderboards and seasons stay accurate. Sign-in records are kept only while needed to keep you signed in and protect your account.',
				'If you delete your account, we delete or anonymize your personal information within 30 days. Your past scores may remain in group history without your name attached. A public scoreboard picture that already shows your name stays until it is removed; send us the link and we will remove it. Copies in database backups are removed as those backups expire.'
			]
		},
		{
			heading: 'Your choices and rights',
			blocks: [
				`You can ask us to give you a copy of your personal information, correct it, or delete it and your account. Email ${contactEmail} from the address on your account, and we will respond within 30 days.`,
				'Depending on where you live, including Colorado, California and the European Union, you may have further rights, such as the right to know how your data is used, to object to some uses, and to complain to a data protection authority. We will honour these rights where they apply. We do not sell personal information or use it for targeted advertising.'
			]
		},
		{
			heading: 'Children',
			blocks: [
				`${siteName} is not meant for children under 13, and we don't knowingly collect personal information from them. If you believe a child under 13 has created an account, email ${contactEmail} and we will delete it.`
			]
		},
		{
			heading: 'Security',
			blocks: [
				'We use encrypted connections (HTTPS), hashed passwords and access controls to protect your information. No service is perfectly secure, so please use a strong password that you don’t use anywhere else.'
			]
		},
		{
			heading: 'Where your data is stored',
			blocks: [
				'Your information is stored and processed in the United States. If you use the Service from another country, your information will be transferred to the United States.'
			]
		},
		{
			heading: 'Changes to this policy',
			blocks: [
				'We may update this policy. When we make a significant change, we will tell you in the app or by email before it takes effect. The date at the top shows when it was last updated.'
			]
		},
		{
			heading: 'Contact',
			blocks: [`Privacy questions or requests? Email ${contactEmail}.`]
		}
	]
}
