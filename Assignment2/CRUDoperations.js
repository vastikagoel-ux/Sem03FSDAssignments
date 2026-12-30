const fs = require('fs');

//create file
fs.writeFile (
    'section1.txt', 'Welcome to Full Stack Development', (err) => {
        if (err) {
            console.error ('Error writing file : ', err);
        } else {
            console.log ('File written successfully.');
        }
});

//read file
fs.readFile (
    'section1.txt', 'utf8', (err, data) => {
        if (err) {
            console.error ('Error reading this file : ', err);
        } else {
            console.log ('File content is given by data : ' + data);
        }
});

//update file
fs.appendFile (
    'section1.txt', '\nSemester 3', (err) => {
        if (err) {
            console.error ('Error updating file : ', err);
        } else {
            console.log ('File updated successfully.');
        }
});

// rename file
fs.rename('section1.txt', 'section1_renamed.txt', (err) => {
    if (err) {
        console.error('Error renaming file:', err);
    } else {
        console.log('File renamed successfully.');
    }
});