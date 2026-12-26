import { expect, test } from '@playwright/test';
import { randomInt, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';

function buildUser({
    firstName = 'Alice',
    lastName = 'Silva',
    phone = '11999990001',
    userStatus = 1
} = {}) {
    const username = `qa147_${randomUUID()}`

    return {
        id: randomInt(1, 1_000_000_000_000),
        username,
        firstName,
        lastName,
        email: `${username}@example.com`,
        password: 'Test147!',
        phone,
        userStatus: Number(userStatus)
    }
}

async function createUser(request, user) {
    const setup = await request.post('user', { data: user })
    expect(setup.status(), 'POST de preparação do usuário').toBe(200)
}

async function cleanupUser(request, userPath) {
    // Registra falhas de limpeza sem substituir uma falha anterior.
    try {
        const cleanup = await request.delete(userPath)
        expect.soft([200, 404], `Limpeza de ${userPath}`).toContain(cleanup.status())
    } catch (error) {
        expect.soft(error, `Falha ao excluir ${userPath}`).toBeUndefined()
    }
}

test.describe('Testes positivos da entidade User', () => {
    test('POST user com sucesso', async ({ request }) => {
        const user = buildUser()
        const userPath = `user/${user.username}`

        try {
            const response = await request.post('user', { data: user })
            expect(response.status()).toBe(200)

            const body = await response.json()
            expect(body.code).toBe(200)
            expect(body.type).toBe('unknown')
            expect(body.message).toBe(String(user.id))

            // Confirma a persistência do usuário criado.
            const getResponse = await request.get(userPath)
            expect(getResponse.status()).toBe(200)

            const savedUser = await getResponse.json()
            expect(savedUser.id).toBe(user.id)
            expect(savedUser.username).toBe(user.username)
            expect(savedUser.firstName).toBe(user.firstName)
            expect(savedUser.lastName).toBe(user.lastName)
            expect(savedUser.email).toBe(user.email)
            expect(savedUser.phone).toBe(user.phone)
            expect(savedUser.userStatus).toBe(user.userStatus)
        } finally {
            await cleanupUser(request, userPath)
        }
    })

    test('GET user com sucesso', async ({ request }) => {
        const user = buildUser()
        const userPath = `user/${user.username}`

        try {
            await createUser(request, user)

            const response = await request.get(userPath)
            expect(response.status()).toBe(200)

            const body = await response.json()
            expect(body.id).toBe(user.id)
            expect(body.username).toBe(user.username)
            expect(body.firstName).toBe(user.firstName)
            expect(body.lastName).toBe(user.lastName)
            expect(body.email).toBe(user.email)
            expect(body.phone).toBe(user.phone)
            expect(body.userStatus).toBe(user.userStatus)
        } finally {
            await cleanupUser(request, userPath)
        }
    })

    test('PUT user com sucesso', async ({ request }) => {
        const user = buildUser()
        const userPath = `user/${user.username}`

        try {
            await createUser(request, user)

            const updatedUser = {
                ...user,
                firstName: 'Mariana',
                lastName: 'Oliveira',
                phone: '11999990002'
            }

            const response = await request.put(userPath, { data: updatedUser })
            expect(response.status()).toBe(200)

            const body = await response.json()
            expect(body.code).toBe(200)
            expect(body.type).toBe('unknown')
            expect(body.message).toBe(String(user.id))

            // Confirma as alterações e a preservação dos demais dados.
            const getResponse = await request.get(userPath)
            expect(getResponse.status()).toBe(200)

            const savedUser = await getResponse.json()
            expect(savedUser.firstName).toBe(updatedUser.firstName)
            expect(savedUser.lastName).toBe(updatedUser.lastName)
            expect(savedUser.phone).toBe(updatedUser.phone)

            expect(savedUser.id).toBe(user.id)
            expect(savedUser.username).toBe(user.username)
            expect(savedUser.email).toBe(user.email)
            expect(savedUser.userStatus).toBe(user.userStatus)
        } finally {
            await cleanupUser(request, userPath)
        }
    })

    test('DELETE user com sucesso', async ({ request }) => {
        const user = buildUser()
        const userPath = `user/${user.username}`
        let deletionConfirmed = false

        try {
            await createUser(request, user)

            const beforeDelete = await request.get(userPath)
            expect(beforeDelete.status()).toBe(200)
            const savedUser = await beforeDelete.json()
            expect(savedUser.id).toBe(user.id)
            expect(savedUser.username).toBe(user.username)

            const response = await request.delete(userPath)
            expect(response.status()).toBe(200)

            const body = await response.json()
            expect(body.code).toBe(200)
            expect(body.type).toBe('unknown')
            expect(body.message).toBe(user.username)

            const afterDelete = await request.get(userPath)
            expect(afterDelete.status()).toBe(404)
            deletionConfirmed = true

            const errorBody = await afterDelete.json()
            expect(errorBody.message).toBe('User not found')
        } finally {
            if (!deletionConfirmed) {
                await cleanupUser(request, userPath)
            }
        }
    })
})

test.describe('Testes DDT da entidade User', () => {
    const users = parse(readFileSync('data/csv/users.csv'), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true
    })

    if (users.length < 3) {
        throw new Error('users.csv deve conter pelo menos três cenários de criação')
    }

    const requiredFields = ['scenario', 'firstName', 'lastName', 'phone', 'userStatus']
    users.forEach((row, index) => {
        for (const field of requiredFields) {
            if (!row[field]?.trim()) {
                throw new Error(`users.csv: campo ${field} ausente ou vazio no registro ${index + 1}`)
            }
        }
        if (!/^\d+$/.test(row.userStatus) || Number(row.userStatus) > 2_147_483_647) {
            throw new Error(`users.csv: userStatus inválido no cenário ${row.scenario}`)
        }

        test(`POST user DDT positivo - ${row.scenario}`, async ({ request }) => {
            const user = buildUser(row)
            const userPath = `user/${user.username}`

            try {
                const response = await request.post('user', { data: user })
                expect(response.status()).toBe(200)

                const body = await response.json()
                expect(body.code).toBe(200)
                expect(body.type).toBe('unknown')
                expect(body.message).toBe(String(user.id))

                const getResponse = await request.get(userPath)
                expect(getResponse.status()).toBe(200)

                const savedUser = await getResponse.json()
                expect(savedUser.id).toBe(user.id)
                expect(savedUser.username).toBe(user.username)
                expect(savedUser.email).toBe(user.email)

                // Confere os dados persistidos diretamente com a linha do CSV.
                expect(savedUser.firstName).toBe(row.firstName)
                expect(savedUser.lastName).toBe(row.lastName)
                expect(savedUser.phone).toBe(row.phone)
                expect(savedUser.userStatus).toBe(Number(row.userStatus))
            } finally {
                await cleanupUser(request, userPath)
            }
        })
    })
})
