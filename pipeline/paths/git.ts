/** Use a fixed installation path, not an executable selected from a mutable PATH. */
export const gitExecutable = process.platform === 'win32' ? 'C:\\Program Files\\Git\\cmd\\git.exe' : '/usr/bin/git';
