#!/usr/bin/env node

import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const LOAD = filename =>
	import(pathToFileURL(filename).href)
	.then(({ default: value }) => value)
	.catch(() => undefined)

const SEARCH = (name, directory) =>
	LOAD(join(directory, name))
	.then(conf =>
		conf !== undefined && Promise.resolve(conf) ||
		dirname(directory) !== directory &&
		SEARCH(name, dirname(directory)) ||
		undefined
	)

readFile(new URL(join('..', 'package.json'), import.meta.url))
	.then(data => JSON.parse(data))
	.then(({ name, main }) =>
		!name && Promise.reject(new Error('name lost')) ||
		!main && Promise.reject(new Error('main lost')) ||
		Promise.resolve({ name, main })
	)
	.then(({ name, main }) =>
		(packageDirectory => (
			Promise.all([
				LOAD(join(packageDirectory, main)),
				SEARCH(`${name}.config.js`, process.cwd())
					.then(conf =>
						conf !== undefined && Promise.resolve(conf) ||
						LOAD(join(packageDirectory, '..', '..', `${name}.config.js`))
					),
			])
		))(fileURLToPath(new URL('..', import.meta.url)))
	)
	.then(([proc, conf]) =>
		process.argv.slice(2).reduce((acc, cur) => acc[cur], proc)(conf || {})
	)
	.catch(error => {
		console.error(error)
		process.exitCode = 1
	})
