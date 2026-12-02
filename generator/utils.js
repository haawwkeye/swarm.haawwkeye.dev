import fs from "node:fs/promises"

// TODO: Automate this
//* Most likely I'll either run a discord bot or just manually do this...
//* If I do it manually it will only contain the most recent and not keep old stuff....
//* But that should be fine! The main issue is if it updates I might not update right away....
//* Thus it is better to run a discord bot... Until it's auto posted somewhere... 
const Schedule = (await fs.readFile("./schedule.txt")).toString()
const SpecialSchedule = (await fs.readFile("./special_schedule.txt")).toString()

class ScheduleEvent {
	constructor(title, time, fullTitle, description) {
		this.title = title
		this.fullTitle = fullTitle
		this.time = Number(time)
		this.description = description ?? ""
	}

	handleCommand(command) {
		if (this.description.includes(command)) {
			let section = this.description.split(`${command}(`)[1].split(")");
			let arg = section[0];
			section.shift()
			this.description = (section !== undefined ? section.join(")") : "").trim();
			return arg
		}
		return false
	}

	getEvent() {
		// Handle commands before anything else
		const endArg = this.handleCommand("@end")
		const onArg = this.handleCommand("@on")

		let title = this.title;
		let description = this.description;
		let lowerTitle = title.toLowerCase();
		let lowerDesc = description.toLowerCase();
		
		let override = "vedal987";

		let hours = 2;
		let mins = 30;
		//let isSecret = false;

		if (onArg) {
			override = onArg;
		} else if (lowerTitle.includes("secretneuroaccount")) {
			//isSecret = true;
			override = "secretneuroaccount";
			let section = this.fullTitle.split("(on");
			
			if (section[0] == "") {
				section = section[1].split(")")
				section = section[section.length - 1];
			} else {
				let ending = section[1].split(")")
				ending = ending[ending.length - 1];
				section = `${section[0].trim()} ${ending.trim()}`
			}

			// TODO: Figure out a better way to get the title, I assume this is fine for now but if the format changes I'll have to change this as well
			if (section !== undefined)
			{
				title = section.trim();
				lowerTitle = title.toLowerCase();
			}
		}

		//console.log(`Title: ${title}\r\nFull: ${this.fullTitle}`)

		const ms = this.time * 1000;

		const startTime = new Date(ms);
		const endTime = new Date(ms);

		// You never know, I just map out 4 hours
		// since that's about how long Hollow Knight streams were...
		// It's been too long since Dev Stream so I have no idea! I assume about the same...
		// After looking into it, Dev Streams are around 3-4+ hours...
		if (endArg) {
			const totalMinutes = Number(endArg);

			hours = Math.floor(totalMinutes / 60);
			mins = totalMinutes % 60;
		} else if (lowerTitle.includes("vedal") || lowerTitle.includes("dev")) {
			hours = 4;
			mins = 0;
		} else if (lowerTitle.includes("skyrim")) // I forgor just based off of twitch
		{
			hours = 3;
			mins = 0;
		} else if (lowerTitle.includes("osu")) {
			// osu is unknown but based on the Evil Stream on Monday it's ending around 3:47 so probably 3:45?
			// Or it was a one time thing and should be like the above skyrim
			hours = 3;
			mins = 45;
		}

		// TODO: Stream Length Detection
		//* Chill streams and Karaoke streams are about 2-3 hours
		//* Collab/Dev streams are about 2-4+ hours long sometimes more sometimes less
		//* So in theory I can just detect via the title or something idk
		
		endTime.setHours(endTime.getHours() + hours);
		endTime.setMinutes(endTime.getMinutes() + mins);

		return {
			id: ms,
			stamp: startTime.toUTCString(),
			start: startTime.toUTCString(),
			end: endTime.toUTCString(),
			summary: title.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'),
			description: description,
			url: `https://twitch.tv/${override}`
			//isSecret ? 'https://twitch.tv/secretneuroaccount' : 'https://twitch.tv/vedal987',
		}
	}
}

function tryGetDay(info) {
	let time;

	try
	{
		time = (info[0].split(":")[1]).trim()
	} catch {
		console.error("Failed to get Day")
	}

	return time
}

function tryGetTime(info) {
	let time;

	try
	{
		time = (info[1].split(":")[1]).trim()
	} catch {
		time = tryGetDay(info)
	}

	return time
}

function readScheduleLine(line) {
	const info = line.split(" - ");
	if (info[1].startsWith("Offline")) return false
	const title = (info[2].split(/(<a?:\w+:\d+>)/)[0]).trim();
	const desc = info.length > 3 ? info[3].trim() : null;
	const time = tryGetTime(info);
	return new ScheduleEvent(title, time, info[2].trim(), desc)
}

function getUpcomingMonday() {
	const resultDate = new Date();
	resultDate.setDate(resultDate.getDate() + (1 + 7 - resultDate.getDay()) % 7);
	console.log(resultDate)
	return resultDate;
}

function PushEvents(schedule, events) {
	for (let i = 0; i < schedule.length; i++) {
		const info = schedule[i];
		let event = readScheduleLine(info);
		if (event) events.push(event)
	}
}

export async function readSchedule()
{
	const schedule = [];
	const special_schedule = [];
	Schedule.split("\n").forEach(line => {
		if (line.startsWith("<t:")) schedule.push(line)
	})
	SpecialSchedule.split("\n").forEach(line => {
		if (line.startsWith("<t:")) special_schedule.push(line)
	})
	
	const events = [];
	let lastDay;
	if (schedule.length > 0)
	{
		lastDay = tryGetDay(schedule.at(-1).split(" - "));
		//console.log(schedule)
		PushEvents(schedule, events)
	} else lastDay = getUpcomingMonday() / 1000 // Schedule is null, Get next monday from current date

	if (special_schedule.length > 0) PushEvents(special_schedule, events)

	return { events: events, lastDay: lastDay }
}
