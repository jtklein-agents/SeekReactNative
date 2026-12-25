import * as authApi from "../../api/auth";
import { createdUser, createdUserToConfirm, oauthToken, oauthTokenWrongPassword, refusedUser } from "../fixtures/api/byHand";
import { fireEvent, renderApp, screen, waitFor } from "../helpers/renderApp";
import { signIn } from "../helpers/signIn";

const fillInSignUp = async () => {
  renderApp( "Signup", {
    user: {
      email: "someone@example.com",
      preferred_observation_license: null,
      preferred_photo_license: null,
      pi_consent: true,
      data_transfer_consent: true,
    },
  } );
  fireEvent.changeText( await screen.findByPlaceholderText( "Username" ), "someone" );
  fireEvent.changeText( screen.getByPlaceholderText( "*********" ), "password" );
};
const pressSignUp = () => fireEvent.press( screen.getByText( "SIGN UP" ) );

describe( "Signing up for iNaturalist", () => {
  it( "logs the new user in", async () => {
    await signIn();
    jest.spyOn( authApi, "createUser" ).mockResolvedValue( createdUser.body );
    jest.spyOn( authApi, "fetchOAuthToken" ).mockResolvedValue( oauthToken.body );

    await fillInSignUp();
    pressSignUp();

    expect( await screen.findByText( /^You’ve linked an iNaturalist account/ ) ).toBeVisible();
  } );

  it( "asks the new user to confirm their email when the server wants that first", async () => {
    jest.spyOn( authApi, "createUser" ).mockResolvedValue( createdUserToConfirm.body );

    await fillInSignUp();
    pressSignUp();

    await waitFor( () => expect( screen.getByTestId( "loginError" ) ).toHaveTextContent( "Please confirm your email address." ) );
  } );

  it( "says why the server refused the user", async () => {
    jest.spyOn( authApi, "createUser" ).mockResolvedValue( refusedUser.body );

    await fillInSignUp();
    pressSignUp();

    await waitFor( () => expect( screen.getByTestId( "loginError" ) ).toHaveTextContent( "Username has already been taken" ) );
  } );

  it( "says why the user could not be created when the request fails", async () => {
    jest.spyOn( authApi, "createUser" ).mockRejectedValue( new TypeError( "Network request failed" ) );

    await fillInSignUp();
    pressSignUp();

    await waitFor( () => expect( screen.getByTestId( "loginError" ) ).toHaveTextContent( "Network request failed" ) );
  } );

  it( "stays on the screen when the new user cannot be logged in", async () => {
    jest.spyOn( authApi, "createUser" ).mockResolvedValue( createdUser.body );
    jest.spyOn( authApi, "fetchOAuthToken" ).mockResolvedValue( oauthTokenWrongPassword.body );

    await fillInSignUp();
    pressSignUp();

    await waitFor( () => expect( screen.getByTestId( "loginError" ) )
      .toHaveTextContent( "The provided authorization grant is invalid." ) );
    expect( screen.queryByText( /^You’ve linked an iNaturalist account/ ) ).not.toBeOnTheScreen();
  } );
} );
